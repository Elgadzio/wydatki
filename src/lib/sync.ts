import { db, deviceId, exportSnapshot, getKV, mergeSnapshot, setKV } from './db'
import { decryptJSON, deriveKey, encryptJSON, newSalt, type Envelope } from './crypto'
import * as drive from './onedrive'
import type { Snapshot } from './types'

/*
 Układ plików w OneDrive (folder aplikacji):
   meta.json             sól do wyprowadzenia klucza + zaszyfrowany „sprawdzian” hasła
   devices/<id>.enc      pełny, zaszyfrowany stan danego urządzenia

 W chmurze nie ma nic jawnego: płatności z Apple Wallet trafiają do pliku w pamięci
 iPhone'a i są importowane ręcznie (patrz wallet.ts), a dopiero potem szyfrowane.

 Każde urządzenie zapisuje WYŁĄCZNIE swój plik w devices/, więc nie ma konfliktów
 zapisu OneDrive. Odczyt = scalenie plików wszystkich urządzeń (nowsza zmiana rekordu wygrywa).
*/

const META = 'meta.json'
const CHECK = 'wydatki-ok'

interface Meta {
  v: 1
  salt: string
  check: Envelope
}

export async function vaultExists(): Promise<boolean> {
  return (await drive.readText(META)) !== null
}

export async function storedKey(): Promise<CryptoKey | undefined> {
  return getKV<CryptoKey>('syncKey')
}

/**
 * Ustawia hasło główne. Jeśli w OneDrive są już dane (inne urządzenie),
 * sprawdza, czy hasło pasuje; jeśli nie ma, zakłada nowy sejf.
 */
export async function setupPassword(password: string): Promise<'created' | 'unlocked'> {
  const existing = await drive.readText(META)
  if (existing) {
    const meta = JSON.parse(existing.text) as Meta
    const key = await deriveKey(password, meta.salt)
    try {
      if ((await decryptJSON<string>(key, meta.check)) !== CHECK) throw new Error()
    } catch {
      throw new Error('Nieprawidłowe hasło — nie pasuje do danych zapisanych w OneDrive.')
    }
    await setKV('syncKey', key)
    return 'unlocked'
  }
  const salt = newSalt()
  const key = await deriveKey(password, salt)
  const meta: Meta = { v: 1, salt, check: await encryptJSON(key, CHECK) }
  await drive.writeText(META, JSON.stringify(meta))
  await setKV('syncKey', key)
  return 'created'
}

export async function forgetKey(): Promise<void> {
  await db.kv.bulkDelete(['syncKey', 'remoteETags', 'lastUploadAt'])
}

export interface SyncResult {
  pulled: number
  pushed: boolean
}

let running: Promise<SyncResult> | null = null

/** Pełna synchronizacja; równoległe wywołania czekają na tę samą operację. */
export function sync(): Promise<SyncResult> {
  if (!running) running = doSync().finally(() => (running = null))
  return running
}

async function doSync(): Promise<SyncResult> {
  const key = await storedKey()
  if (!key) throw new Error('Najpierw ustaw hasło szyfrowania.')
  const me = await deviceId()

  // 1. Pobierz stan innych urządzeń (tylko te pliki, które się zmieniły).
  const eTags = (await getKV<Record<string, string>>('remoteETags')) ?? {}
  let pulled = 0
  for (const item of await drive.list('devices')) {
    if (!item.name.endsWith('.enc') || item.name === `${me}.enc`) continue
    if (eTags[item.name] === item.eTag) continue
    const file = await drive.readText(`devices/${item.name}`)
    if (!file) continue
    const snap = await decryptJSON<Snapshot>(key, JSON.parse(file.text) as Envelope)
    pulled += await mergeSnapshot(snap)
    eTags[item.name] = file.eTag
  }
  await setKV('remoteETags', eTags)

  // 2. Wyślij własny stan, jeśli coś się zmieniło od ostatniego wysłania.
  const changedAt = (await getKV<number>('localChangeAt')) ?? 0
  const uploadedAt = (await getKV<number>('lastUploadAt')) ?? -1
  let pushed = false
  if (changedAt > uploadedAt || pulled > 0) {
    const started = Date.now()
    await drive.writeText(`devices/${me}.enc`, JSON.stringify(await encryptJSON(key, await exportSnapshot())))
    await setKV('lastUploadAt', started)
    pushed = true
  }
  await setKV('lastSyncAt', Date.now())
  return { pulled, pushed }
}
