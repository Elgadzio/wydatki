import { sha256Hex } from './crypto'
import { parseLooseDate, today } from './dates'
import { parseAmount } from './money'

/**
 * Jedna linia zapisana przez skrót iOS po płatności w Apple Wallet:
 *   data|kwota|sprzedawca|karta
 * np. „2026-12-10T12:34:56+01:00|12,50 zł|BIEDRONKA 1234|Visa mBank”
 */
export interface WalletEntry {
  id: string
  line: string
  date: string
  amount: number
  merchant: string
  card: string
}

export async function parseWalletLine(raw: string): Promise<WalletEntry | null> {
  const line = raw.trim()
  if (!line || line.startsWith('#')) return null
  const [dateRaw = '', amountRaw = '', merchant = '', card = ''] = line.split('|').map((p) => p.trim())
  const amount = parseAmount(amountRaw)
  if (amount === null || amount === 0) return null
  // Id wynika z treści linii, więc import tej samej linii na dwóch urządzeniach
  // daje ten sam rekord, a nie duplikat.
  const id = 'w-' + (await sha256Hex(line)).slice(0, 24)
  return { id, line, date: parseLooseDate(dateRaw) ?? today(), amount, merchant, card }
}

export async function parseWalletInbox(text: string): Promise<WalletEntry[]> {
  const out: WalletEntry[] = []
  for (const l of text.split(/\r?\n/)) {
    const e = await parseWalletLine(l)
    if (e) out.push(e)
  }
  return out
}

export interface WalletImportResult {
  /** Nowe płatności dodane do bazy. */
  added: number
  /** Płatności, które już były (zaimportowane wcześniej, także na innym urządzeniu, albo usunięte). */
  skipped: number
  /** Nowe płatności bez dopasowanej kategorii. */
  uncategorized: number
}

/**
 * Importuje zawartość pliku zapisanego przez skrót iOS (w pamięci iPhone'a).
 * Ten sam plik można importować wiele razy: id wynika z treści linii, więc
 * raz dodana (albo usunięta) płatność nie pojawi się ponownie.
 */
export async function importWalletText(text: string): Promise<WalletImportResult> {
  const { db, markDirty } = await import('./db')
  const { categorize } = await import('./rules')
  const entries = await parseWalletInbox(text)
  let added = 0
  let uncategorized = 0
  for (const e of entries) {
    if (await db.transactions.get(e.id)) continue
    const categoryId = await categorize(e.merchant)
    if (!categoryId) uncategorized++
    await db.transactions.put({
      id: e.id,
      date: e.date,
      amount: e.amount,
      kind: 'expense',
      categoryId,
      note: '',
      merchant: e.merchant || undefined,
      card: e.card || undefined,
      source: 'wallet',
      updatedAt: Date.now(),
    })
    added++
  }
  if (added) await markDirty()
  return { added, skipped: entries.length - added, uncategorized }
}
