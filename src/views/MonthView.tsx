import { useMemo, useState } from 'react'
import { CategoryBars, PageHead, TxRow } from '../components/Common'
import { IconSearch } from '../components/Icons'
import { WalletImportButton } from '../components/WalletImport'
import { currentMonth, dayLabel, monthLabel, shiftMonth, today } from '../lib/dates'
import { bookLabels, byCategory, monthRange, totals, useBook, useBudgets, useCategoryMap, useTransactions } from '../lib/hooks'
import { formatMoney } from '../lib/money'
import type { Transaction } from '../lib/types'

interface Props {
  month: string
  setMonth: (m: string) => void
  onEdit: (tx: Transaction) => void
}

/** „w grudniu” – miejscownik nazw miesięcy. */
const MONTHS_LOC = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu']

export function MonthView({ month, setMonth, onEdit }: Props) {
  const [from, to] = monthRange(month)
  const txs = useTransactions(from, to)
  const prevMonth = shiftMonth(month, -1)
  const [pFrom, pTo] = monthRange(prevMonth)
  const prevTxs = useTransactions(pFrom, pTo)
  const cats = useCategoryMap()
  const book = useBook()
  const L = bookLabels(book)
  const budgets = useBudgets()
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState<string | null>(null)

  const t = useMemo(() => totals(txs ?? []), [txs])
  const prev = useMemo(() => totals(prevTxs ?? []), [prevTxs])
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

  // Dni, które upłynęły w miesiącu (bieżący miesiąc: do dziś; przeszłe: wszystkie).
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()
  const isCurrent = month === currentMonth()
  const elapsed = isCurrent ? Number(today().slice(8, 10)) : month < currentMonth() ? daysInMonth : 0
  const balance = t.income - t.expense
  const diff = prev.expense ? (t.expense - prev.expense) / prev.expense : null

  const title = monthLabel(month)

  return (
    <div className="page">
      <PageHead
        title={title.charAt(0).toUpperCase() + title.slice(1)}
        onPrev={() => setMonth(shiftMonth(month, -1))}
        onNext={() => setMonth(shiftMonth(month, 1))}
        onReset={() => setMonth(currentMonth())}
        isCurrent={isCurrent}
      >
        {book === 'personal' && <WalletImportButton compact />}
      </PageHead>

      <div className="month-layout">
        <div className="month-main">
          <section className="card hero">
            <div className="hero-main">
              <div className="eyebrow">
                {L.spentIn} {MONTHS_LOC[m - 1]}
              </div>
              <div className="hero-value">{formatMoney(t.expense)}</div>
              <div className="hero-sub">
                {diff !== null ? (
                  <span className={'delta ' + (diff > 0 ? 'up' : 'down')}>
                    {diff > 0 ? '▲' : '▼'} {Math.abs(Math.round(diff * 100))}%
                  </span>
                ) : null}
                {diff !== null ? `niż w ${MONTHS_LOC[Number(prevMonth.slice(5, 7)) - 1]}` : 'Brak danych z poprzedniego miesiąca'}
              </div>
            </div>
            <dl className="hero-stats">
              <div>
                <dt>Przychody</dt>
                <dd className="pos">{formatMoney(t.income)}</dd>
              </div>
              <div>
                <dt>{L.balance}</dt>
                <dd className={balance >= 0 ? 'pos' : 'neg'}>
                  {balance > 0 ? '+' : ''}
                  {formatMoney(balance)}
                </dd>
              </div>
              <div>
                <dt>Średnio dziennie</dt>
                <dd>{elapsed ? formatMoney(Math.round(t.expense / elapsed)) : '—'}</dd>
              </div>
            </dl>
          </section>

          {uncategorized > 0 && (
            <button className="notice" onClick={() => setCatFilter('')}>
              <b>{uncategorized}</b> {uncategorized === 1 ? 'transakcja czeka' : 'transakcji czeka'} na kategorię
              <span className="notice-cta">Pokaż</span>
            </button>
          )}

          <div className="cards-2">
            <section className="card">
              <h2 className="card-title">{L.expense} wg kategorii</h2>
              <CategoryBars
                data={spent}
                cats={cats}
                total={t.expense}
                active={catFilter}
                onPick={(id) => setCatFilter(catFilter === id ? null : id)}
              />
            </section>

            <section className="card">
              <h2 className="card-title">Budżety</h2>
              {budgetRows.length === 0 ? (
                <p className="muted empty">Nie masz jeszcze budżetów. Ustaw limity w zakładce Budżety.</p>
              ) : (
                <ul className="budgets">
                  {budgetRows.map(({ b, cat, used }) => {
                    const pct = used / b.monthly
                    const state = pct > 1 ? 'over' : pct > 0.85 ? 'warn' : 'ok'
                    return (
                      <li key={b.id}>
                        <div className="budget-head">
                          <span className="budget-name">
                            {cat!.icon} {cat!.name}
                          </span>
                          <span className="budget-amt">
                            {formatMoney(used)} <span className="muted">/ {formatMoney(b.monthly)}</span>
                          </span>
                        </div>
                        <div className="meter" role="meter" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
                          <div className={'meter-fill ' + state} style={{ width: `${Math.min(pct, 1) * 100}%` }} />
                        </div>
                        <div className={'budget-note ' + state}>
                          {state === 'over'
                            ? `⚠ Przekroczony o ${formatMoney(used - b.monthly)}`
                            : `Zostało ${formatMoney(b.monthly - used)}`}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>

        <section className="card tx-card">
          <div className="tx-head">
            <h2 className="card-title">Transakcje</h2>
            <label className="search">
              <IconSearch />
              <input type="search" placeholder="Szukaj" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Szukaj transakcji" />
            </label>
          </div>
          {catFilter !== null && (
            <button className="filter-pill" onClick={() => setCatFilter(null)}>
              {cats.get(catFilter)?.name ?? 'Bez kategorii'} <span aria-hidden>✕</span>
            </button>
          )}
          <div className="tx-scroll">
            {txs && days.length === 0 && (
              <p className="muted empty">{query || catFilter !== null ? 'Nic nie pasuje do filtra.' : 'Brak transakcji w tym miesiącu.'}</p>
            )}
            {days.map(([date, list]) => (
              <div key={date} className="day">
                <div className="day-head">
                  <span>{dayLabel(date)}</span>
                  <span>{formatMoney(list.reduce((s, x) => s + (x.kind === 'expense' ? x.amount : 0), 0))}</span>
                </div>
                <ul className="txlist">
                  {list.map((x) => (
                    <TxRow key={x.id} tx={x} cat={cats.get(x.categoryId ?? '')} onClick={() => onEdit(x)} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
