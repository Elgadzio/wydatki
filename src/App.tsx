import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TxForm } from './components/TxForm'
import { getKV, seedDefaults } from './lib/db'
import { currentMonth } from './lib/dates'
import * as drive from './lib/onedrive'
import { storedKey, sync } from './lib/sync'
import type { Transaction } from './lib/types'
import { BudgetsView } from './views/BudgetsView'
import { MonthView } from './views/MonthView'
import { SettingsView } from './views/SettingsView'
import { YearView } from './views/YearView'

type Tab = 'month' | 'year' | 'budgets' | 'settings'

const TABS: Array<[Tab, string, string]> = [
  ['month', 'Miesiąc', '📅'],
  ['year', 'Rok', '📊'],
  ['budgets', 'Budżety', '🎯'],
  ['settings', 'Ustawienia', '⚙️'],
]

export default function App() {
  const [tab, setTab] = useState<Tab>('month')
  const [month, setMonth] = useState(currentMonth())
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [editing, setEditing] = useState<Transaction | null | 'new'>(null)
  const [syncStatus, setSyncStatus] = useState('')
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
      if (r.walletImported) parts.push(`z Wallet: ${r.walletImported}`)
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

  return (
    <div className="app">
      <header className="topbar">
        <h1>Wydatki</h1>
        {drive.account() && (
          <button className={'sync-badge' + (syncError ? ' err' : '')} onClick={runSync} title={syncStatus || 'Synchronizuj'}>
            {syncing ? '⟳' : syncError ? '⚠' : '☁'}
          </button>
        )}
        <nav className="tabs-top">
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
      </header>

      <main>
        {tab === 'month' && <MonthView month={month} setMonth={setMonth} onEdit={setEditing} />}
        {tab === 'year' && (
          <YearView
            year={year}
            setYear={setYear}
            openMonth={(m) => {
              setMonth(m)
              setTab('month')
            }}
          />
        )}
        {tab === 'budgets' && <BudgetsView />}
        {tab === 'settings' && <SettingsView onSync={runSync} syncStatus={syncStatus} />}
      </main>

      <button className="fab" onClick={() => setEditing('new')} aria-label="Dodaj transakcję">+</button>

      <nav className="tabs-bottom">
        {TABS.map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <span>{icon}</span>
            {label}
          </button>
        ))}
      </nav>

      {editing && <TxForm tx={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
