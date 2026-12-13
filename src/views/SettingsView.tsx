import { PageHead } from '../components/Common'
import { WalletImportButton } from '../components/WalletImport'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { db, exportSnapshot, getKV, mergeSnapshot, newId, PALETTE, remove, save } from '../lib/db'
import { useAllCategories, useBook, useCategories } from '../lib/hooks'
import * as drive from '../lib/onedrive'
import { forgetKey, setupPassword, storedKey, vaultExists } from '../lib/sync'
import type { Category, Kind, Snapshot } from '../lib/types'

export function SettingsView({ onSync, syncStatus }: { onSync: () => void; syncStatus: string }) {
  return (
    <div className="page">
      <PageHead title="Ustawienia" />
      <div className="settings-grid">
      <SyncCard onSync={onSync} syncStatus={syncStatus} />
      <WalletCard />
      <CategoriesCard />
      <RulesCard />
      <BackupCard />
      </div>
    </div>
  )
}

// ---------------- synchronizacja ----------------

function SyncCard({ onSync, syncStatus }: { onSync: () => void; syncStatus: string }) {
  const acc = drive.account()
  const hasKey = useLiveQuery(async () => !!(await storedKey()))
  const lastSync = useLiveQuery(() => getKV<number>('lastSyncAt'))
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (!drive.isConfigured()) {
    return (
      <section className="card">
        <h2 className="card-title">Synchronizacja OneDrive</h2>
        <p className="muted">
          Brak identyfikatora aplikacji Microsoft. Zarejestruj aplikację (instrukcja w <code>README.md</code>) i wpisz go
          do pliku <code>.env.local</code> jako <code>VITE_MS_CLIENT_ID</code>. Do tego czasu dane są tylko na tym urządzeniu.
        </p>
      </section>
    )
  }

  async function unlock(e: FormEvent) {
    e.preventDefault()
    if (pass.length < 10) return setMsg('Hasło musi mieć co najmniej 10 znaków.')
    setBusy(true)
    setMsg('Sprawdzam…')
    try {
      // Nowy sejf wymaga potwierdzenia hasła; przy istniejącym wystarczy jedno pole.
      if (!(await vaultExists()) && pass !== pass2) {
        setMsg('Tworzysz nowy sejf — powtórz hasło w drugim polu, żeby uniknąć literówki.')
        return
      }
      const res = await setupPassword(pass)
      setMsg(res === 'created' ? 'Utworzono zaszyfrowany sejf w OneDrive.' : 'Odblokowano — pobieram dane.')
      setPass('')
      setPass2('')
      onSync()
    } catch (err) {
      setMsg((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">Synchronizacja OneDrive</h2>
      {!acc ? (
        <>
          <p className="muted">Zaloguj się kontem Microsoft. Aplikacja dostaje dostęp tylko do własnego folderu <code>Aplikacje</code> w OneDrive.</p>
          <button className="btn primary" onClick={() => drive.signIn()}>Zaloguj do OneDrive</button>
        </>
      ) : !hasKey ? (
        <form onSubmit={unlock} className="stack">
          <p className="muted">
            Zalogowano jako <b>{acc.username}</b>. Ustaw <b>hasło szyfrowania</b> — dane w OneDrive będą zaszyfrowane i bez niego
            nikt (łącznie z Microsoftem) ich nie odczyta. <b>Zapamiętaj je: nie da się go odzyskać.</b> Na kolejnych
            urządzeniach wpisz to samo hasło.
          </p>
          <input type="password" autoComplete="new-password" placeholder="Hasło (min. 10 znaków)" value={pass} onChange={(e) => setPass(e.target.value)} />
          <input type="password" autoComplete="new-password" placeholder="Powtórz hasło (przy pierwszym ustawieniu)" value={pass2} onChange={(e) => setPass2(e.target.value)} />
          {pass2 && pass !== pass2 && <p className="error">Hasła się różnią.</p>}
          <button className="btn primary" disabled={busy || (!!pass2 && pass !== pass2)}>Ustaw / odblokuj</button>
          {msg && <p className="small">{msg}</p>}
        </form>
      ) : (
        <div className="stack">
          <p>
            🔒 Zaszyfrowana synchronizacja włączona · <b>{acc.username}</b>
          </p>
          <p className="muted small">
            {syncStatus || (lastSync ? `Ostatnia synchronizacja: ${new Date(lastSync).toLocaleString('pl-PL')}` : 'Jeszcze nie synchronizowano.')}
          </p>
          <div className="actions left">
            <button className="btn primary" onClick={onSync}>Synchronizuj teraz</button>
            <button
              className="btn"
              onClick={async () => {
                if (confirm('Wylogować to urządzenie? Dane lokalne zostaną, synchronizacja się zatrzyma.')) {
                  await forgetKey()
                  await drive.signOut()
                  location.reload()
                }
              }}
            >
              Wyloguj
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ---------------- Apple Wallet ----------------

function WalletCard() {
  return (
    <section className="card">
      <h2 className="card-title">Apple Wallet</h2>
      <div className="stack">
        <p className="muted small">
          Skrót iOS po każdej płatności Apple Pay dopisuje linię do pliku <code>wallet.txt</code> w pamięci iPhone'a
          (Pliki → Na moim iPhonie). Plik nie trafia do chmury. Stuknij przycisk i wybierz ten plik: nowe płatności
          zostaną dodane, a te zaimportowane wcześniej pominięte, więc możesz wybierać ten sam plik za każdym razem.
        </p>
        <div className="actions left">
          <WalletImportButton />
        </div>
        <details>
          <summary>Jak skonfigurować skrót?</summary>
          <ol className="small steps">
            <li>Pliki → Na moim iPhonie: utwórz folder <b>Wydatki</b>.</li>
            <li>Skróty → Automatyzacja → + → <b>Portfel</b> → <b>Gdy użyto karty</b>, zaznacz karty, <b>Uruchom natychmiast</b>.</li>
            <li>Akcja <b>Tekst</b>: <code>[Bieżąca data]|[Kwota]|[Sprzedawca]|[Karta]</code> (data w formacie ISO 8601 z godziną; Kwota, Sprzedawca, Karta to pola <b>Wejścia skrótu</b>).</li>
            <li>Akcja <b>Dołącz na końcu pliku tekstowego</b>: folder <b>Na moim iPhonie → Wydatki</b>, plik <code>wallet.txt</code>, nowy wiersz włączony.</li>
          </ol>
        </details>
      </div>
    </section>
  )
}

// ---------------- kategorie ----------------

function CategoriesCard() {
  const cats = useCategories()
  const book = useBook()
  const [kind, setKind] = useState<Kind>('expense')
  const list = cats.filter((c) => c.kind === kind)

  async function add() {
    const name = prompt('Nazwa nowej kategorii')?.trim()
    if (!name) return
    const icon = prompt('Emoji (opcjonalnie)', '🏷️')?.trim() || '🏷️'
    await save<Category>('categories', {
      id: newId(),
      name,
      icon,
      kind,
      book: book === 'business' ? 'business' : undefined,
      color: PALETTE[cats.length % PALETTE.length],
      order: Math.max(0, ...cats.map((c) => c.order)) + 1,
      updatedAt: 0,
    })
  }

  async function edit(c: Category) {
    const name = prompt('Nazwa', c.name)?.trim()
    if (!name) return
    const icon = prompt('Emoji', c.icon)?.trim() || c.icon
    await save('categories', { ...c, name, icon })
  }

  async function move(c: Category, dir: -1 | 1) {
    const i = list.indexOf(c)
    const other = list[i + dir]
    if (!other) return
    await save('categories', { ...c, order: other.order })
    await save('categories', { ...other, order: c.order })
  }

  async function del(c: Category) {
    const used = await db.transactions.where('categoryId').equals(c.id).filter((t) => !t.deleted).count()
    if (!confirm(used ? `Kategoria ma ${used} transakcji — zostaną bez kategorii. Usunąć?` : `Usunąć „${c.name}”?`)) return
    await remove('categories', c.id)
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Kategorie {book === 'business' ? 'firmowe' : 'prywatne'}</h2>
        <div className="segmented small">
          <button className={kind === 'expense' ? 'on' : ''} onClick={() => setKind('expense')}>{book === 'business' ? 'Koszty' : 'Wydatki'}</button>
          <button className={kind === 'income' ? 'on' : ''} onClick={() => setKind('income')}>Przychody</button>
        </div>
      </div>
      <ul className="cat-edit">
        {list.map((c, i) => (
          <li key={c.id}>
            <label className="swatch" style={{ background: c.color }} title="Zmień kolor">
              <select value={c.color} onChange={(e) => save('categories', { ...c, color: e.target.value })} aria-label="Kolor">
                {PALETTE.map((p, j) => <option key={p} value={p}>Kolor {j + 1}</option>)}
              </select>
            </label>
            <button className="link grow" onClick={() => edit(c)}>{c.icon} {c.name}</button>
            <button className="icon-btn" disabled={i === 0} onClick={() => move(c, -1)} aria-label="W górę">↑</button>
            <button className="icon-btn" disabled={i === list.length - 1} onClick={() => move(c, 1)} aria-label="W dół">↓</button>
            <button className="icon-btn" onClick={() => del(c)} aria-label="Usuń">🗑</button>
          </li>
        ))}
      </ul>
      <button className="btn" onClick={add}>+ Dodaj kategorię</button>
    </section>
  )
}

// ---------------- reguły ----------------

function RulesCard() {
  const rules = useLiveQuery(async () => (await db.rules.toArray()).filter((r) => !r.deleted)) ?? []
  const cats = new Map(useAllCategories().map((c) => [c.id, c]))
  return (
    <section className="card">
      <h2 className="card-title">Reguły kategoryzacji</h2>
      <p className="muted small">
        Tworzą się same, gdy przypiszesz kategorię transakcji ze sprzedawcą. Kolejne płatności u tego sprzedawcy dostaną ją automatycznie.
      </p>
      {rules.length === 0 ? (
        <p className="muted">Brak reguł.</p>
      ) : (
        <ul className="rules">
          {rules.map((r) => (
            <li key={r.id}>
              <code>{r.pattern}</code> → {cats.get(r.categoryId)?.name ?? '?'}
              <button className="icon-btn" onClick={() => remove('rules', r.id)} aria-label="Usuń regułę">✕</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ---------------- kopia zapasowa ----------------

function BackupCard() {
  const [msg, setMsg] = useState('')

  async function download() {
    const snap = await exportSnapshot()
    const blob = new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `wydatki-kopia-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function restore(file: File) {
    try {
      const snap = JSON.parse(await file.text()) as Snapshot
      if (snap.v !== 1 || !Array.isArray(snap.transactions)) throw new Error('To nie jest kopia tej aplikacji.')
      const n = await mergeSnapshot(snap)
      setMsg(`Zaimportowano/zaktualizowano ${n} rekordów.`)
    } catch (e) {
      setMsg('Błąd: ' + (e as Error).message)
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">Kopia zapasowa</h2>
      <p className="muted small">Plik JSON z wszystkimi danymi (niezaszyfrowany — przechowuj go ostrożnie).</p>
      <div className="actions left">
        <button className="btn" onClick={download}>Pobierz kopię</button>
        <label className="btn">
          Wczytaj kopię
          <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </label>
      </div>
      {msg && <p className="small">{msg}</p>}
    </section>
  )
}
