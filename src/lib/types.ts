// Wszystkie rekordy synchronizowane mają id, znacznik czasu ostatniej zmiany
// i flagę usunięcia (usuwamy „miękko”, żeby usunięcie też się zsynchronizowało).
export interface SyncRecord {
  id: string
  updatedAt: number
  deleted?: boolean
}

export type Kind = 'expense' | 'income'

export interface Category extends SyncRecord {
  name: string
  kind: Kind
  color: string
  icon: string
  order: number
}

export type Source = 'manual' | 'wallet' | 'import'

export interface Transaction extends SyncRecord {
  /** Data w formacie YYYY-MM-DD (czas lokalny). */
  date: string
  /** Kwota w groszach, zawsze dodatnia; znak wynika z `kind`. */
  amount: number
  kind: Kind
  categoryId: string | null
  note: string
  merchant?: string
  card?: string
  source: Source
}

/** Miesięczny limit dla kategorii wydatków. id = `budget-<categoryId>`. */
export interface Budget extends SyncRecord {
  categoryId: string
  monthly: number
}

/** Reguła: jeśli nazwa sprzedawcy zawiera `pattern`, przypisz kategorię. */
export interface Rule extends SyncRecord {
  pattern: string
  categoryId: string
}

export interface Snapshot {
  v: 1
  deviceId: string
  exportedAt: number
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  rules: Rule[]
}

export const SYNC_TABLES = ['categories', 'transactions', 'budgets', 'rules'] as const
export type SyncTable = (typeof SYNC_TABLES)[number]
