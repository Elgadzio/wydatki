import { useMemo, useState } from 'react'
import { CategoryBars, Stat, Stepper, TxRow } from '../components/Common'
import { currentMonth, dayLabel, monthLabel, shiftMonth } from '../lib/dates'
import { byCategory, monthRange, totals, useBudgets, useCategoryMap, useTransactions } from '../lib/hooks'
import { formatMoney } from '../lib/money'
import type { Transaction } from '../lib/types'

interface Props {
  month: string
  setMonth: (m: string) => void
  onEdit: (tx: Transaction) => void
}

export function MonthView({ month, setMonth, onEdit }: Props) {
  const [from, to] = monthRange(month)
  const txs = useTransactions(from, to)
  const cats = useCategoryMap()
  const budgets = useBudgets()
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState<string | null>(null)

  const t = useMemo(() => totals(txs ?? []), [txs])
  const spent = useMemo(() => byCategory(txs ?? [], 'expense'), [txs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (txs ?? []).filter(
      (x) =>
        (catFilter === null || (x.categoryId ?? '') === catFilter) &&
        (!q || [x.merchant, x.note, cats.get(x.categoryId ?? '')?.name].some((s) => s?.toLowerCase().includes(q))),
    )
  }, [txs, query, catFilter, cats])

  const days = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const x of filtered) m.set(x.date, [...(m.get(x.date) ?? []), x])
    return [...m.entries()]
  }, [filtered])

  const budgetRows = budgets
    .map((b) => ({ b, cat: cats.get(b.categoryId), used: spent.get(b.categoryId) ?? 0 }))
    .filter((r) => r.cat)
    .sort((a, b) => b.used / b.b.monthly - a.used / a.b.monthly)

  const uncategorized = (txs ?? []).filter((x) => !x.categoryId).length

  return (
    <div className="view">
      <Stepper
        label={monthLabel(month)}
        onPrev={() => setMonth(shiftMonth(month, -1))}
        onNext={() => setMonth(shiftMonth(month, 1))}
        onReset={() => setMonth(currentMonth())}
      />

      <section className="stats">
        <Stat label="Wydatki" value={t.expense} tone="neg" />
        <Stat label="Przychody" value={t.income} tone="pos" />
        <Stat label="Bilans" value={t.income - t.expense} tone={t.income - t.expense >= 0 ? 'pos' : 'neg'} />
      </section>

      {uncategorized > 0 && (
        <button className="notice" onClick={() => setCatFilter('')}>
          {uncategorized} {uncategorized === 1 ? 'transakcja czeka' : 'transakcji czeka'} na kategorię — pokaż
        </button>
      )}

      <div className="grid2">
        {budgetRows.length > 0 && (
          <section className="card">
            <h3>Budżety</h3>
            <ul className="budgets">
              {budgetRows.map(({ b, cat, used }) => {
                const pct = used / b.monthly
                const state = pct > 1 ? 'over' : pct > 0.85 ? 'warn' : 'ok'
                return (
                  <li key={b.id}>
                    <div className="budget-head">
                      <span>{cat!.icon} {cat!.name}</span>
                      <span className={'budget-state ' + state}>
                        {state === 'over' ? '⚠ przekroczony · ' : ''}
                        {formatMoney(used)} / {formatMoney(b.monthly)}
                      </span>
                    </div>
                    <div className="meter" role="meter" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
                      <div className={'meter-fill ' + state} style={{ width: `${Math.min(pct, 1) * 100}%` }} />
                    </div>
                    <div className="muted small">
                      {pct <= 1 ? `zostało ${formatMoney(b.monthly - used)}` : `ponad o ${formatMoney(used - b.monthly)}`}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <section className="card">
          <h3>Wydatki wg kategorii</h3>
          <CategoryBars data={spent} cats={cats} total={t.expense} onPick={(id) => setCatFilter(catFilter === id ? null : id)} />
        </section>
      </div>

      <section className="card">
        <div className="list-head">
          <h3>Transakcje</h3>
          <input className="search" type="search" placeholder="Szukaj…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {catFilter !== null && (
          <button className="filter-pill" onClick={() => setCatFilter(null)}>
            {cats.get(catFilter)?.name ?? 'Bez kategorii'} ✕
          </button>
        )}
        {txs && days.length === 0 && <p className="muted">Brak transakcji. Dodaj pierwszą przyciskiem +.</p>}
        {days.map(([date, list]) => (
          <div key={date} className="day">
            <div className="day-head">
              <span>{dayLabel(date)}</span>
              <span className="muted">
                {formatMoney(list.reduce((s, x) => s + (x.kind === 'expense' ? x.amount : 0), 0))}
              </span>
            </div>
            <ul className="txlist">
              {list.map((x) => (
                <TxRow key={x.id} tx={x} cat={cats.get(x.categoryId ?? '')} onClick={() => onEdit(x)} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  )
}
