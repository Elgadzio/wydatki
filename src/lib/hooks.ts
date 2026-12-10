import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { Budget, Category, Transaction } from './types'

export function useCategories(): Category[] {
  return (
    useLiveQuery(async () =>
      (await db.categories.toArray()).filter((c) => !c.deleted).sort((a, b) => a.order - b.order),
    ) ?? []
  )
}

export function useCategoryMap(): Map<string, Category> {
  const cats = useCategories()
  return new Map(cats.map((c) => [c.id, c]))
}

/** Transakcje z zakresu dat [from, to] włącznie, od najnowszych. */
export function useTransactions(from: string, to: string): Transaction[] | undefined {
  return useLiveQuery(
    async () =>
      (await db.transactions.where('date').between(from, to, true, true).toArray())
        .filter((t) => !t.deleted)
        .sort((a, b) => (a.date === b.date ? b.updatedAt - a.updatedAt : b.date.localeCompare(a.date))),
    [from, to],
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
