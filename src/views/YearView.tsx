import { useMemo, useState } from 'react'
import { CategoryBars, PageHead, Stat } from '../components/Common'
import { MonthlyChart, type MonthPoint } from '../components/MonthlyChart'
import { MONTHS_SHORT } from '../lib/dates'
import { bookLabels, byCategory, totals, useBook, useCategoryMap, useTransactions, yearRange } from '../lib/hooks'
import { formatMoney, formatShort } from '../lib/money'

interface Props {
  year: number
  setYear: (y: number) => void
  openMonth: (month: string) => void
}

export function YearView({ year, setYear, openMonth }: Props) {
  const [from, to] = yearRange(year)
  const raw = useTransactions(from, to)
  const txs = useMemo(() => raw ?? [], [raw])
  const cats = useCategoryMap()
  const L = bookLabels(useBook())
  const [showTable, setShowTable] = useState(false)

  const t = totals(txs)
  const monthly = useMemo<MonthPoint[]>(() => {
    const out = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 }))
    for (const x of txs) out[Number(x.date.slice(5, 7)) - 1][x.kind] += x.amount
    return out
  }, [txs])

  // Średnia liczona z miesięcy, które już minęły (lub mają dane), żeby bieżący rok nie zaniżał średniej.
  const now = new Date()
  const monthsElapsed =
    year < now.getFullYear() ? 12 : year > now.getFullYear() ? 0 : now.getMonth() + 1
  const activeMonths = Math.max(monthsElapsed, monthly.filter((m) => m.expense || m.income).length, 1)

  const spent = byCategory(txs, 'expense')
  const earned = byCategory(txs, 'income')

  // Tabela: kategoria × miesiąc
  const matrix = useMemo(() => {
    const m = new Map<string, number[]>()
    for (const x of txs) {
      if (x.kind !== 'expense') continue
      const k = x.categoryId ?? ''
      if (!m.has(k)) m.set(k, Array(12).fill(0))
      m.get(k)![Number(x.date.slice(5, 7)) - 1] += x.amount
    }
    return [...m.entries()].sort((a, b) => b[1].reduce((s, v) => s + v, 0) - a[1].reduce((s, v) => s + v, 0))
  }, [txs])

  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    <div className="page">
      <PageHead title={`Rok ${year}`} onPrev={() => setYear(year - 1)} onNext={() => setYear(year + 1)} onReset={() => setYear(now.getFullYear())} isCurrent={year === now.getFullYear()} />

      <section className="stats stats-4">
        <Stat label={`${L.expense} w roku`} value={t.expense} tone="neg" />
        <Stat label="Przychody w roku" value={t.income} tone="pos" />
        <Stat label={L.balance} value={t.income - t.expense} tone={t.income >= t.expense ? 'pos' : 'neg'} />
        <Stat label={`Średnio ${L.expense.toLowerCase()} / mies.`} value={Math.round(t.expense / activeMonths)} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Miesiąc po miesiącu</h2>
          <div className="segmented small"><button className={!showTable ? "on" : ""} onClick={() => setShowTable(false)}>Wykres</button><button className={showTable ? "on" : ""} onClick={() => setShowTable(true)}>Tabela</button></div>
        </div>
        {showTable ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Kategoria</th>
                  {MONTHS_SHORT.map((m) => <th key={m}>{m}</th>)}
                  <th>Razem</th>
                </tr>
              </thead>
              <tbody>
                {matrix.map(([id, row]) => (
                  <tr key={id || 'none'}>
                    <td>{cats.get(id) ? `${cats.get(id)!.icon} ${cats.get(id)!.name}` : 'Bez kategorii'}</td>
                    {row.map((v, i) => <td key={i} className="num">{v ? formatShort(v) : '·'}</td>)}
                    <td className="num"><b>{formatShort(row.reduce((s, v) => s + v, 0))}</b></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{L.expense}</td>
                  {monthly.map((m, i) => <td key={i} className="num">{formatShort(m.expense)}</td>)}
                  <td className="num"><b>{formatShort(t.expense)}</b></td>
                </tr>
                <tr>
                  <td>Przychody</td>
                  {monthly.map((m, i) => <td key={i} className="num">{formatShort(m.income)}</td>)}
                  <td className="num"><b>{formatShort(t.income)}</b></td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <>
            <MonthlyChart data={monthly} onPick={(i) => openMonth(`${year}-${pad(i + 1)}`)} />
            <p className="muted small chart-hint">Najedź lub stuknij w miesiąc, żeby zobaczyć szczegóły.</p>
          </>
        )}
      </section>

      <div className="cards-2">
        <section className="card">
          <h2 className="card-title">{L.expense} wg kategorii</h2>
          <CategoryBars data={spent} cats={cats} total={t.expense} limit={8} />
        </section>
        <section className="card">
          <h2 className="card-title">Przychody wg kategorii</h2>
          <CategoryBars data={earned} cats={cats} total={t.income} />
          <p className="muted small" style={{ marginTop: 12 }}>
            {L.balance === 'Dochód' ? 'Rentowność' : 'Stopa oszczędności'}: <b>{t.income ? Math.round(((t.income - t.expense) / t.income) * 100) : 0}%</b> · średnio{' '}
            {formatMoney(Math.round((t.income - t.expense) / activeMonths))} / mies.
          </p>
        </section>
      </div>
    </div>
  )
}
