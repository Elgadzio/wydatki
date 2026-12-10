import { useState } from 'react'
import { PageHead } from '../components/Common'
import { remove, save } from '../lib/db'
import { currentMonth, monthLabel, shiftMonth } from '../lib/dates'
import { byCategory, monthRange, useBudgets, useCategories, useTransactions } from '../lib/hooks'
import { formatMoney, parseAmount } from '../lib/money'
import type { Budget, Category } from '../lib/types'

export function BudgetsView() {
  const cats = useCategories().filter((c) => c.kind === 'expense')
  const budgets = useBudgets()
  const month = currentMonth()
  const [from, to] = monthRange(month)
  const txs = useTransactions(from, to) ?? []
  const spent = byCategory(txs, 'expense')

  // Średnia z 3 poprzednich miesięcy jako podpowiedź przy ustalaniu limitu.
  const [pf] = monthRange(shiftMonth(month, -3))
  const [, pt] = monthRange(shiftMonth(month, -1))
  const prev = byCategory(useTransactions(pf, pt) ?? [], 'expense')

  const byCat = new Map(budgets.map((b) => [b.categoryId, b]))
  const total = budgets.reduce((s, b) => s + b.monthly, 0)
  const totalSpent = budgets.reduce((s, b) => s + (spent.get(b.categoryId) ?? 0), 0)

  return (
    <div className="page budgets-page">
      <PageHead title="Budżety" />
      <section className="card">
        <h2 className="card-title">Miesięczne limity</h2>
        <p className="muted small">
          Ustaw kwotę, którą chcesz wydawać na kategorię w miesiącu. Puste pole = brak limitu. Postęp widać w widoku miesiąca.
        </p>
        <div className="budget-total">
          <span>Suma limitów</span>
          <b>{formatMoney(total)}</b>
          <span className="muted">wydano w {monthLabel(month)}: {formatMoney(totalSpent)}</span>
        </div>
        <ul className="budget-edit">
          {cats.map((c) => (
            <BudgetRow key={`${c.id}-${byCat.get(c.id)?.monthly ?? 0}`} cat={c} budget={byCat.get(c.id)} spent={spent.get(c.id) ?? 0} avg={Math.round((prev.get(c.id) ?? 0) / 3)} />
          ))}
        </ul>
      </section>
    </div>
  )
}

function BudgetRow({ cat, budget, spent, avg }: { cat: Category; budget?: Budget; spent: number; avg: number }) {
  const initial = budget ? String(budget.monthly / 100).replace('.', ',') : ''
  const [value, setValue] = useState(initial)

  async function commit() {
    if (value === initial) return
    const g = value.trim() ? parseAmount(value) : 0
    const id = `budget-${cat.id}`
    if (!g) {
      if (budget) await remove('budgets', id)
      setValue('')
    } else {
      await save<Budget>('budgets', { id, categoryId: cat.id, monthly: g, updatedAt: 0 })
    }
  }

  return (
    <li>
      <span className="be-name">
        {cat.icon} {cat.name}
        <span className="muted small be-sub">
          {' '}teraz {formatMoney(spent)}{avg ? ` · śr. 3 mies. ${formatMoney(avg)}` : ''}
        </span>
      </span>
      <label className="be-input">
        <input
          inputMode="decimal"
          placeholder="—"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label={`Limit dla ${cat.name}`}
        />
        zł
      </label>
    </li>
  )
}
