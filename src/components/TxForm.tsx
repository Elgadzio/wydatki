import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { newId, remove, save } from '../lib/db'
import { IconClose } from './Icons'
import { today } from '../lib/dates'
import { bookLabels, useBook, useCategories } from '../lib/hooks'
import { parseAmount } from '../lib/money'
import { learn } from '../lib/rules'
import { bookOf, type Kind, type Transaction } from '../lib/types'

interface Props {
  tx: Transaction | null
  onClose: () => void
}

export function TxForm({ tx, onClose }: Props) {
  const current = useBook()
  const book = tx ? bookOf(tx) : current
  const L = bookLabels(book)
  const cats = useCategories(book)
  const [kind, setKind] = useState<Kind>(tx?.kind ?? 'expense')
  const [amount, setAmount] = useState(tx ? (tx.amount / 100).toFixed(2).replace('.', ',') : '')
  const [categoryId, setCategoryId] = useState<string | null>(tx?.categoryId ?? null)
  const [date, setDate] = useState(tx?.date ?? today())
  const [note, setNote] = useState(tx?.note ?? '')
  const [merchant, setMerchant] = useState(tx?.merchant ?? '')
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)

  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  const isNew = !tx

  useEffect(() => {
    if (isNew) amountRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isNew])

  const visible = cats.filter((c) => c.kind === kind)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const grosze = parseAmount(amount)
    if (!grosze) return setError('Podaj kwotę większą od zera.')
    const record: Transaction = {
      id: tx?.id ?? newId(),
      source: tx?.source ?? 'manual',
      card: tx?.card,
      updatedAt: 0,
      date,
      amount: grosze,
      kind,
      book: book === 'business' ? 'business' : undefined,
      categoryId: visible.some((c) => c.id === categoryId) ? categoryId : null,
      note: note.trim(),
      merchant: merchant.trim() || undefined,
    }
    await save('transactions', record)
    // Zmiana kategorii u sprzedawcy = nowa reguła na przyszłość.
    if (book === 'personal' && record.merchant && record.categoryId && record.categoryId !== tx?.categoryId) {
      await learn(record.merchant, record.categoryId)
    }
    onClose()
  }

  async function del() {
    if (tx && confirm('Usunąć tę transakcję?')) {
      await remove('transactions', tx.id)
      onClose()
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="sheet-head">
          <h2>
            {tx ? 'Edytuj' : 'Nowa transakcja'}
            {book === 'business' && <span className="book-badge">Firma</span>}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij"><IconClose /></button>
        </header>

        <div className="segmented" role="tablist">
          <button type="button" className={kind === 'expense' ? 'on' : ''} onClick={() => setKind('expense')}>{book === 'business' ? 'Koszt' : 'Wydatek'}</button>
          <button type="button" className={kind === 'income' ? 'on' : ''} onClick={() => setKind('income')}>Przychód</button>
        </div>

        <label className="amount-field">
          <input
            ref={amountRef}
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError('')
            }}
            aria-label="Kwota"
          />
          <span>zł</span>
        </label>
        {error && <p className="error">{error}</p>}

        <div className="chips">
          {visible.map((c) => (
            <button
              type="button"
              key={c.id}
              className={'chip' + (categoryId === c.id ? ' on' : '')}
              style={{ '--c': c.color } as CSSProperties}
              onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
            >
              <span>{c.icon}</span> {c.name}
            </button>
          ))}
        </div>

        <div className="row2">
          <label>
            Data
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label>
            {L.counterparty}
            <input value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder={L.counterpartyHint} />
          </label>
        </div>
        <label>
          Notatka
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="opcjonalnie" />
        </label>
        {tx?.card && <p className="muted small">Karta: {tx.card} · źródło: {tx.source === 'wallet' ? 'Apple Wallet' : tx.source}</p>}

        <div className="actions">
          {tx && <button type="button" className="btn danger" onClick={del}>Usuń</button>}
          <button type="submit" className="btn primary">Zapisz</button>
        </div>
      </form>
    </div>
  )
}
