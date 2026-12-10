import Dexie, { type Table } from 'dexie'
import type { Budget, Category, Kind, Rule, Snapshot, SyncRecord, SyncTable, Transaction } from './types'

interface KV {
  key: string
  value: unknown
}

class WydatkiDB extends Dexie {
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>
  budgets!: Table<Budget, string>
  rules!: Table<Rule, string>
  kv!: Table<KV, string>

  constructor() {
    super('wydatki')
    this.version(1).stores({
      categories: 'id, kind, updatedAt',
      transactions: 'id, date, kind, categoryId, updatedAt',
      budgets: 'id, categoryId, updatedAt',
      rules: 'id, updatedAt',
      kv: 'key',
    })
  }
}

export const db = new WydatkiDB()

export function table(name: SyncTable): Table<SyncRecord, string> {
  return db[name] as unknown as Table<SyncRecord, string>
}

// ---------- ustawienia (lokalne dla urządzenia, nie synchronizowane) ----------

export async function getKV<T>(key: string): Promise<T | undefined> {
  return (await db.kv.get(key))?.value as T | undefined
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value })
}

export async function deviceId(): Promise<string> {
  let id = await getKV<string>('deviceId')
  if (!id) {
    id = crypto.randomUUID()
    await setKV('deviceId', id)
  }
  return id
}

/** Zmienia się przy każdym zapisie, żeby synchronizacja wiedziała, że jest coś do wysłania. */
export async function markDirty(): Promise<void> {
  await setKV('localChangeAt', Date.now())
}

// ---------- zapis rekordów ----------

export function newId(): string {
  return crypto.randomUUID()
}

export async function save<T extends SyncRecord>(name: SyncTable, record: T): Promise<T> {
  const r = { ...record, updatedAt: Date.now() }
  await table(name).put(r)
  await markDirty()
  return r
}

export async function remove(name: SyncTable, id: string): Promise<void> {
  const existing = await table(name).get(id)
  if (!existing) return
  await table(name).put({ ...existing, deleted: true, updatedAt: Date.now() })
  await markDirty()
}

// ---------- domyślne kategorie ----------

// Kolejność kolorów zgodna z paletą kategorialną (sprawdzona pod kątem daltonizmu).
export const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']

const DEFAULTS: Array<[string, string, Kind]> = [
  ['Spożywcze', '🛒', 'expense'],
  ['Restauracje', '🍽️', 'expense'],
  ['Transport', '🚌', 'expense'],
  ['Paliwo', '⛽', 'expense'],
  ['Mieszkanie', '🏠', 'expense'],
  ['Rachunki', '💡', 'expense'],
  ['Zdrowie', '💊', 'expense'],
  ['Ubrania', '👕', 'expense'],
  ['Rozrywka', '🎬', 'expense'],
  ['Subskrypcje', '🔁', 'expense'],
  ['Prezenty', '🎁', 'expense'],
  ['Inne', '📦', 'expense'],
  ['Wynagrodzenie', '💼', 'income'],
  ['Inne przychody', '💰', 'income'],
]

function slug(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-')
}

/**
 * Domyślne kategorie mają stałe id i updatedAt = 0, więc dwa urządzenia,
 * które zainicjują je niezależnie, nie utworzą duplikatów, a każda edycja wygrywa.
 */
export async function seedDefaults(): Promise<void> {
  if ((await db.categories.count()) > 0) return
  await db.categories.bulkPut(
    DEFAULTS.map(([name, icon, kind], i) => ({
      id: `cat-${slug(name)}`,
      name,
      icon,
      kind,
      color: PALETTE[i % PALETTE.length],
      order: i,
      updatedAt: 0,
    })),
  )
}

// ---------- snapshot (kopia zapasowa i synchronizacja) ----------

export async function exportSnapshot(): Promise<Snapshot> {
  return {
    v: 1,
    deviceId: await deviceId(),
    exportedAt: Date.now(),
    categories: await db.categories.toArray(),
    transactions: await db.transactions.toArray(),
    budgets: await db.budgets.toArray(),
    rules: await db.rules.toArray(),
  }
}

/**
 * Scala snapshot z lokalną bazą: dla każdego rekordu wygrywa nowsza wersja
 * (last-writer-wins po updatedAt). Zwraca liczbę zmienionych rekordów.
 */
export async function mergeSnapshot(snap: Pick<Snapshot, SyncTable>): Promise<number> {
  let changed = 0
  await db.transaction('rw', [db.categories, db.transactions, db.budgets, db.rules], async () => {
    for (const name of ['categories', 'transactions', 'budgets', 'rules'] as const) {
      const incoming = (snap[name] ?? []) as SyncRecord[]
      if (!incoming.length) continue
      const t = table(name)
      const local = await t.bulkGet(incoming.map((r) => r.id))
      const winners = incoming.filter((r, i) => !local[i] || r.updatedAt > local[i]!.updatedAt)
      if (winners.length) {
        await t.bulkPut(winners)
        changed += winners.length
      }
    }
  })
  return changed
}
