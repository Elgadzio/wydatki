import { useState, type CSSProperties, type ReactNode } from 'react'
import { formatMoney } from '../lib/money'
import { IconChevronLeft, IconChevronRight } from './Icons'
import type { Category, Transaction } from '../lib/types'

export function Stat({ label, value, tone }: { label: string; value: number; tone?: 'pos' | 'neg' | 'plain' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={'stat-value ' + (tone ?? 'plain')}>{formatMoney(value)}</div>
    </div>
  )
}

/** Nagłówek strony: tytuł (np. miesiąc) ze strzałkami i opcjonalne akcje po prawej. */
export function PageHead({
  title,
  onPrev,
  onNext,
  onReset,
  isCurrent,
  children,
}: {
  title: string
  onPrev?: () => void
  onNext?: () => void
  onReset?: () => void
  isCurrent?: boolean
  children?: ReactNode
}) {
  return (
    <header className="page-head">
      <div className="page-title">
        <h1>{title}</h1>
        {onPrev && (
          <div className="stepper">
            <button className="icon-btn" onClick={onPrev} aria-label="Poprzedni">
              <IconChevronLeft />
            </button>
            <button className="icon-btn" onClick={onNext} aria-label="Następny">
              <IconChevronRight />
            </button>
            {!isCurrent && onReset && (
              <button className="pill" onClick={onReset}>
                Dziś
              </button>
            )}
          </div>
        )}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  )
}

/** Poziome słupki: udział kategorii. Kolor = kolor kategorii (tożsamość), etykiety zawsze w tekście. */
export function CategoryBars({
  data,
  cats,
  total,
  onPick,
  active = null,
  limit = 6,
}: {
  data: Map<string, number>
  cats: Map<string, Category>
  total: number
  onPick?: (categoryId: string) => void
  active?: string | null
  limit?: number
}) {
  const [all, setAll] = useState(false)
  const rows = [...data.entries()].sort((a, b) => b[1] - a[1])
  const max = rows[0]?.[1] ?? 0
  if (!rows.length) return <p className="muted empty">Brak danych w tym okresie.</p>
  const shown = all ? rows : rows.slice(0, limit)
  return (
    <>
      <ul className={'catbars' + (active !== null ? ' has-active' : '')}>
        {shown.map(([id, sum]) => {
          const c = cats.get(id)
          const color = c?.color ?? 'var(--text-3)'
          const Tag = onPick ? 'button' : 'div'
          return (
            <li key={id || 'none'}>
              <Tag className={'catbar' + (active === id ? ' active' : '')} onClick={onPick ? () => onPick(id) : undefined}>
                <span className="cat-icon" style={{ '--c': color } as CSSProperties}>{c?.icon ?? '❔'}</span>
                <span className="catbar-body">
                  <span className="catbar-row">
                    <span className="catbar-name">{c?.name ?? 'Bez kategorii'}</span>
                    <span className="catbar-val">{formatMoney(sum)}</span>
                  </span>
                  <span className="catbar-row">
                    <span className="catbar-track">
                      <span className="catbar-fill" style={{ width: `${max ? (sum / max) * 100 : 0}%`, background: color }} />
                    </span>
                    <span className="catbar-pct">{total ? Math.round((sum / total) * 100) : 0}%</span>
                  </span>
                </span>
              </Tag>
            </li>
          )
        })}
      </ul>
      {rows.length > limit && (
        <button className="link more" onClick={() => setAll(!all)}>
          {all ? 'Pokaż mniej' : `Pokaż wszystkie (${rows.length})`}
        </button>
      )}
    </>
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
        <span className="cat-icon" style={{ '--c': cat?.color ?? 'var(--text-3)' } as CSSProperties}>{cat?.icon ?? '❔'}</span>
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
