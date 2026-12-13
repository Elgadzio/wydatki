import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext } from 'react'
import { db } from './db'
import { bookOf, type Book, type Budget, type Category, type Transaction } from './types'

/** Aktualnie oglądana księga (prywatne / firma). Wszystkie widoki filtrują dane według niej. */
export const BookContext = createContext<Book>('personal')

export function useBook(): Book {
  return useContext(BookContext)
}

/** Etykiety zależne od księgi: w firmie mówimy o kosztach i dochodzie. */
export function bookLabels(book: Book) {
  return book === 'business'
    ? { expense: 'Koszty', income: 'Przychody', balance: 'Dochód', spentIn: 'Koszty w', counterparty: 'Kontrahent', counterpartyHint: 'np. nazwa firmy' }
    : { expense: 'Wydatki', income: 'Przychody', balance: 'Bilans', spentIn: 'Wydano w', counterparty: 'Sprzedawca', counterpartyHint: 'np. Biedronka' }
}

/** Kategorie danej księgi (domyślnie: bieżącej). */
export function useCategories(book?: Book): Category[] {
  const current = useBook()
  const b = book ?? current
  return (
    useLiveQuery(
      async () =>
        (await db.categories.toArray())
          .filter((c) => !c.deleted && bookOf(c) === b)
          .sort((a, b) => a.order - b.order),
      [b],
    ) ?? []
  )
}

/** Wszystkie kategorie, niezależnie od księgi (np. do opisu reguł). */
export function useAllCategories(): Category[] {
  return useLiveQuery(async () => (await db.categories.toArray()).filter((c) => !c.deleted)) ?? []
}

export function useCategoryMap(): Map<string, Category> {
  const cats = useCategories()
  return new Map(cats.map((c) => [c.id, c]))
}

/** Transakcje z zakresu dat [from, to] włącznie, od najnowszych. */
export function useTransactions(from: string, to: string): Transaction[] | undefined {
  const book = useBook()
  return useLiveQuery(
    async () =>
      (await db.transactions.where('date').between(from, to, true, true).toArray())
        .filter((t) => !t.deleted && bookOf(t) === book)
        .sort((a, b) => (a.date === b.date ? b.updatedAt - a.updatedAt : b.date.localeCompare(a.date))),
    [from, to, book],
  )
}

export function useBudgets(): Budget[] {
  return useLiveQuery(async () => (await db.budgets.toArray()).filter((b) => !b.deleted && b.monthly > 0)) ?? []
}

export function monthRange(month: string): [string, string] {
  return [`${month}-01`, `${month}-31`]
}

export function yearRange(year: number): [string, string] {
  return [`${year}-01-01`, `${year}-12-31`]
}

export interface Totals {
  income: number
  expense: number
}

export function totals(txs: Transaction[]): Totals {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (t.kind === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense }
}

/** Suma wydatków (lub przychodów) per kategoria. Klucz '' = bez kategorii. */
export function byCategory(txs: Transaction[], kind: 'expense' | 'income'): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of txs) {
    if (t.kind !== kind) continue
    const k = t.categoryId ?? ''
    m.set(k, (m.get(k) ?? 0) + t.amount)
  }
  return m
}
