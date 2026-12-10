import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { MONTHS, MONTHS_SHORT } from '../lib/dates'
import { formatMoney, formatShort } from '../lib/money'

export interface MonthPoint {
  income: number
  expense: number
}

function niceMax(v: number): number {
  if (v <= 0) return 100_00
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= v) return m * exp
  return 10 * exp
}

/** Szerokość elementu w pikselach, aktualizowana przy zmianie rozmiaru okna. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // Pierwszy pomiar od razu (ResizeObserver w tle potrafi się spóźnić), potem przy każdej zmianie.
    setWidth(Math.round(el.getBoundingClientRect().width))
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * Słupki grupowane: przychody i wydatki w każdym miesiącu. Jedna oś, legenda,
 * podpowiedź po najechaniu/stuknięciu. Rysowany w rzeczywistych pikselach,
 * więc tekst ma ten sam rozmiar na telefonie i na PC.
 */
export function MonthlyChart({ data, onPick }: { data: MonthPoint[]; onPick?: (monthIndex: number) => void }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const narrow = W < 520
  const H = narrow ? 220 : 300
  const M = { top: 10, right: 4, bottom: 26, left: narrow ? 40 : 56 }
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.income, d.expense))))
  const iw = Math.max(0, W - M.left - M.right)
  const ih = H - M.top - M.bottom
  const band = iw / 12
  const gap = 2
  const bw = Math.max(3, Math.min(22, (band - (narrow ? 6 : 14)) / 2))
  const y = (v: number) => M.top + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)

  const bar = (x: number, v: number, cls: string) => {
    const h = Math.max(0, (v / max) * ih)
    if (h < 0.5) return null
    const r = Math.min(4, h, bw / 2)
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
  let tipStyle: CSSProperties = {}
  if (hover !== null) {
    const left = M.left + band * hover
    // Przy krawędziach podpowiedź wyrównujemy do środka wykresu, żeby nie wychodziła poza ekran.
    if (hover < 4) tipStyle = { left: left + band / 2 - 16 }
    else if (hover > 7) tipStyle = { right: W - (left + band / 2) - 16 }
    else tipStyle = { left: left + band / 2, transform: 'translateX(-50%)' }
  }

  return (
    <div className="chart">
      <div className="legend">
        <span><i className="sw income" /> Przychody</span>
        <span><i className="sw expense" /> Wydatki</span>
      </div>
      <div className="chart-box" ref={ref} onMouseLeave={() => setHover(null)}>
        {W > 0 && (
          <svg width={W} height={H} role="img" aria-label="Przychody i wydatki w poszczególnych miesiącach">
            {ticks.map((t) => (
              <g key={t}>
                <line className="grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
                <text className="axis" x={M.left - 8} y={y(t) + 4} textAnchor="end">
                  {narrow && t >= 1000_00 ? `${formatShort(t / 1000)} tys.` : formatShort(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = M.left + band * i + band / 2
              return (
                <g key={i}>
                  {hover === i && <rect className="hover-band" x={M.left + band * i + 1} y={M.top} width={band - 2} height={ih} rx={6} />}
                  {bar(cx - bw - gap / 2, d.income, 'bar income')}
                  {bar(cx + gap / 2, d.expense, 'bar expense')}
                  <text className={'axis' + (hover === i ? ' on' : '')} x={cx} y={H - 7} textAnchor="middle">
                    {narrow ? MONTHS_SHORT[i].charAt(0).toUpperCase() : MONTHS_SHORT[i]}
                  </text>
                  <rect
                    className="hit"
                    x={M.left + band * i}
                    y={0}
                    width={band}
                    height={H}
                    onMouseEnter={() => setHover(i)}
                    onClick={() => (onPick && hover === i ? onPick(i) : setHover(i))}
                  />
                </g>
              )
            })}
          </svg>
        )}
        {h && hover !== null && (
          <div className="tooltip" style={tipStyle}>
            <strong>{MONTHS[hover].charAt(0).toUpperCase() + MONTHS[hover].slice(1)}</strong>
            <div><i className="sw income" /> Przychody <b>{formatMoney(h.income)}</b></div>
            <div><i className="sw expense" /> Wydatki <b>{formatMoney(h.expense)}</b></div>
            <div className="muted">Bilans <b>{formatMoney(h.income - h.expense)}</b></div>
            {onPick && (
              <button className="tip-link" onClick={() => onPick(hover)}>
                Szczegóły miesiąca →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
