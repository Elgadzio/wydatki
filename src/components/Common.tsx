import { formatMoney } from '../lib/money'
import type { Category, Transaction } from '../lib/types'

export function Stat({ label, value, tone }: { label: string; value: number; tone?: 'pos' | 'neg' | 'plain' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={'stat-value ' + (tone ?? 'plain')}>{formatMoney(value)}</div>
    </div>
  )
}

export function Stepper({ label, onPrev, onNext, onReset }: { label: string; onPrev: () => void; onNext: () => void; onReset?: () => void }) {
  return (
    <div className="stepper">
      <button className="icon-btn" onClick={onPrev} aria-label="Poprzedni">‹</button>
      <button className="stepper-label" onClick={onReset} title="Wróć do bieżącego">{label}</button>
      <button className="icon-btn" onClick={onNext} aria-label="Następny">›</button>
    </div>
  )
}

/** Poziome słupki: udział kategorii. Kolor = kolor kategorii (tożsamość), etykiety zawsze w tekście. */
export function CategoryBars({
  data,
  cats,
  total,
  onPick,
}: {
  data: Map<string, number>
  cats: Map<string, Category>
  total: number
  onPick?: (categoryId: string) => void
}) {
  const rows = [...data.entries()].sort((a, b) => b[1] - a[1])
  const max = rows[0]?.[1] ?? 0
  if (!rows.length) return <p className="muted">Brak danych.</p>
  return (
    <ul className="catbars">
      {rows.map(([id, sum]) => {
        const c = cats.get(id)
        return (
          <li key={id || 'none'}>
            <button className="catbar" onClick={() => onPick?.(id)} title={`${c?.name ?? 'Bez kategorii'}: ${formatMoney(sum)}`}>
              <span className="catbar-name">
                <span className="dot" style={{ background: c?.color ?? 'var(--text-3)' }} />
                {c ? `${c.icon} ${c.name}` : 'Bez kategorii'}
              </span>
              <span className="catbar-val">
                {formatMoney(sum)} <span className="muted">{total ? Math.round((sum / total) * 100) : 0}%</span>
              </span>
              <span className="catbar-track">
                <span className="catbar-fill" style={{ width: `${max ? (sum / max) * 100 : 0}%`, background: c?.color ?? 'var(--text-3)' }} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function TxRow({ tx, cat, onClick }: { tx: Transaction; cat?: Category; onClick: () => void }) {
  const title = tx.merchant || tx.note || cat?.name || 'Bez opisu'
  const sub = [cat ? cat.name : 'Bez kategorii', tx.merchant && tx.note ? tx.note : '', tx.source === 'wallet' ? 'Wallet' : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <li>
      <button className="txrow" onClick={onClick}>
        <span className="tx-icon" style={{ background: cat ? cat.color + '22' : 'var(--surface-2)' }}>{cat?.icon ?? '❔'}</span>
        <span className="tx-main">
          <span className="tx-title">{title}</span>
          <span className={'tx-sub' + (!cat ? ' warn' : '')}>{sub}</span>
        </span>
        <span className={'tx-amount ' + (tx.kind === 'income' ? 'pos' : '')}>
          {tx.kind === 'income' ? '+' : '−'}
          {formatMoney(tx.amount)}
        </span>
      </button>
    </li>
  )
}
