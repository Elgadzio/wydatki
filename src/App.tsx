import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { IconAlert, IconCalendar, IconChart, IconCloud, IconPlus, IconSettings, IconSync, IconTarget } from './components/Icons'
import { TxForm } from './components/TxForm'
import { getKV, seedDefaults } from './lib/db'
import { currentMonth } from './lib/dates'
import * as drive from './lib/onedrive'
import { storedKey, sync } from './lib/sync'
import { BookContext } from './lib/hooks'
import type { Book, Transaction } from './lib/types'
import { BudgetsView } from './views/BudgetsView'
import { MonthView } from './views/MonthView'
import { SettingsView } from './views/SettingsView'
import { YearView } from './views/YearView'

type Tab = 'month' | 'year' | 'budgets' | 'settings'

const TABS: Array<[Tab, string, () => ReactElement]> = [
  ['month', 'Miesiąc', IconCalendar],
  ['year', 'Rok', IconChart],
  ['budgets', 'Budżety', IconTarget],
  ['settings', 'Ustawienia', IconSettings],
]

export default function App() {
  const [tab, setTab] = useState<Tab>('month')
  const [month, setMonth] = useState(currentMonth())
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [editing, setEditing] = useState<Transaction | null | 'new'>(null)
  const [syncStatus, setSyncStatus] = useState('')
  // Wybrana księga jest ustawieniem tego urządzenia (nie synchronizujemy go).
  const [book, setBookState] = useState<Book>(() => (localStorage.getItem('wydatki.book') === 'business' ? 'business' : 'personal'))
  const setBook = (b: Book) => {
    setBookState(b)
    localStorage.setItem('wydatki.book', b)
  }
  const bookSwitch = (
    <div className="segmented book-switch" role="tablist" aria-label="Księga">
      <button role="tab" aria-selected={book === 'personal'} className={book === 'personal' ? 'on' : ''} onClick={() => setBook('personal')}>
        Prywatne
      </button>
      <button role="tab" aria-selected={book === 'business'} className={book === 'business' ? 'on' : ''} onClick={() => setBook('business')}>
        Firma
      </button>
    </div>
  )
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    seedDefaults()
    drive.initAuth().catch((e) => setSyncStatus('Logowanie: ' + (e as Error).message)).finally(() => setAuthReady(true))
  }, [])

  const runSync = useCallback(async () => {
    if (!drive.isConfigured() || !drive.account() || !(await storedKey())) return
    setSyncStatus('Synchronizuję…')
    try {
      const r = await sync()
      const parts = []
      if (r.pulled) parts.push(`pobrano ${r.pulled}`)
      if (r.pushed) parts.push('wysłano zmiany')
      setSyncStatus(`Zsynchronizowano ${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}${parts.length ? ' · ' + parts.join(', ') : ''}`)
    } catch (e) {
      setSyncStatus('Błąd synchronizacji: ' + (e as Error).message)
    }
  }, [])

  // Synchronizacja: po starcie, po powrocie do aplikacji i kilka sekund po każdej zmianie.
  useEffect(() => {
    if (!authReady) return
    runSync()
    const onVis = () => document.visibilityState === 'visible' && runSync()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [authReady, runSync])

  const localChangeAt = useLiveQuery(() => getKV<number>('localChangeAt'))
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!authReady || localChangeAt === undefined) return
    const t = setTimeout(runSync, 4000)
    return () => clearTimeout(t)
  }, [localChangeAt, authReady, runSync])

  const syncing = syncStatus.startsWith('Synchronizuję')
  const syncError = syncStatus.startsWith('Błąd')

  const signedIn = !!drive.account()
  const go = (t: Tab) => {
    setTab(t)
    window.scrollTo({ top: 0 })
  }

  const syncButton = signedIn && (
    <button
      className={'sync-btn' + (syncError ? ' err' : '') + (syncing ? ' spinning' : '')}
      onClick={runSync}
      title={syncStatus || 'Synchronizuj teraz'}
      aria-label="Synchronizuj teraz"
    >
      {syncError ? <IconAlert /> : syncing ? <IconSync /> : <IconCloud />}
    </button>
  )

  return (
    <BookContext.Provider value={book}>
    <div className="shell" data-book={book}>
      <aside className="sidebar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="32" height="32" />
          <span>Wydatki</span>
        </div>
        {bookSwitch}
        <button className="btn primary add-btn" onClick={() => setEditing('new')}>
          <IconPlus /> Dodaj transakcję
        </button>
        <nav className="side-nav">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          {signedIn ? (
            <button className={'side-sync' + (syncError ? ' err' : '')} onClick={runSync} title="Synchronizuj teraz">
              {syncError ? <IconAlert /> : syncing ? <IconSync /> : <IconCloud />}
              <span>{syncStatus || 'Synchronizacja OneDrive'}</span>
            </button>
          ) : (
            <button className="side-sync" onClick={() => go('settings')}>
              <IconCloud />
              <span>Dane tylko na tym urządzeniu</span>
            </button>
          )}
        </div>
      </aside>

      <div className="content">
        <header className="mobile-top">
          <span className="brand small">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="26" height="26" />
            Wydatki
          </span>
          {bookSwitch}
          {syncButton}
        </header>

        <main>
          {tab === 'month' && <MonthView month={month} setMonth={setMonth} onEdit={setEditing} />}
          {tab === 'year' && (
            <YearView
              year={year}
              setYear={setYear}
              openMonth={(m) => {
                setMonth(m)
                go('month')
              }}
            />
          )}
          {tab === 'budgets' && <BudgetsView />}
          {tab === 'settings' && <SettingsView onSync={runSync} syncStatus={syncStatus} />}
        </main>
      </div>

      <button className="fab" onClick={() => setEditing('new')} aria-label="Dodaj transakcję">
        <IconPlus />
      </button>

      <nav className="tabbar">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {editing && <TxForm tx={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
    </BookContext.Provider>
  )
}
