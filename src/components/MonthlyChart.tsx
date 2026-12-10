import { useState } from 'react'
import { MONTHS, MONTHS_SHORT } from '../lib/dates'
import { formatMoney, formatShort } from '../lib/money'

export interface MonthPoint {
  income: number
  expense: number
}

const W = 720
const H = 260
const M = { top: 12, right: 8, bottom: 28, left: 52 }

function niceMax(v: number): number {
  if (v <= 0) return 100_00
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= v) return m * exp
  return 10 * exp
}

/** Słupki grupowane: przychody i wydatki w każdym miesiącu. Jedna oś, etykiety w tekście, podpowiedź po najechaniu. */
export function MonthlyChart({ data, onPick }: { data: MonthPoint[]; onPick?: (monthIndex: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.income, d.expense))))
  const iw = W - M.left - M.right
  const ih = H - M.top - M.bottom
  const band = iw / 12
  const bw = Math.min(18, (band - 10) / 2)
  const y = (v: number) => M.top + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)

  const bar = (x: number, v: number, cls: string) => {
    const h = Math.max(0, (v / max) * ih)
    if (h < 0.5) return null
    const r = Math.min(4, h)
    const top = M.top + ih - h
    // Zaokrąglony tylko koniec z danymi; podstawa przy osi prosta.
    return (
      <path
        className={cls}
        d={`M${x},${M.top + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${M.top + ih} Z`}
      />
    )
  }

  const h = hover !== null ? data[hover] : null

  return (
    <div className="chart">
      <div className="legend">
        <span><i className="sw income" /> Przychody</span>
        <span><i className="sw expense" /> Wydatki</span>
      </div>
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Przychody i wydatki w poszczególnych miesiącach">
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
              <text className="axis" x={M.left - 8} y={y(t) + 4} textAnchor="end">{formatShort(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = M.left + band * i + band / 2
            return (
              <g key={i}>
                {hover === i && <rect className="hover-band" x={M.left + band * i} y={M.top} width={band} height={ih} />}
                {bar(cx - bw - 1, d.income, 'bar income')}
                {bar(cx + 1, d.expense, 'bar expense')}
                <text className="axis" x={cx} y={H - 8} textAnchor="middle">{MONTHS_SHORT[i]}</text>
                <rect
                  className="hit"
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={ih + M.bottom}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onPick?.(i)}
                />
              </g>
            )
          })}
        </svg>
        {h && hover !== null && (
          <div className="tooltip" style={{ left: `${((M.left + band * hover + band / 2) / W) * 100}%` }}>
            <strong>{MONTHS[hover]}</strong>
            <div><i className="sw income" /> Przychody <b>{formatMoney(h.income)}</b></div>
            <div><i className="sw expense" /> Wydatki <b>{formatMoney(h.expense)}</b></div>
            <div className="muted">Bilans <b>{formatMoney(h.income - h.expense)}</b></div>
          </div>
        )}
      </div>
    </div>
  )
}
