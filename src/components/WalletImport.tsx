import { useEffect, useRef, useState } from 'react'
import { importWalletText } from '../lib/wallet'
import { IconWallet } from './Icons'

/** Przycisk „Importuj z Wallet”: wybór pliku wallet.txt z pamięci telefonu i import płatności. */
export function WalletImportButton({ compact = false }: { compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null)

  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 6000)
    return () => clearTimeout(t)
  }, [msg])

  async function onFile(file: File | undefined) {
    if (!file) return
    try {
      const r = await importWalletText(await file.text())
      if (r.added === 0 && r.skipped === 0) setMsg({ text: 'W pliku nie ma żadnych płatności.', error: true })
      else if (r.added === 0) setMsg({ text: `Brak nowych płatności (${r.skipped} już zaimportowanych).` })
      else
        setMsg({
          text:
            `Dodano ${r.added} ${r.added === 1 ? 'płatność' : 'płatności'}` +
            (r.uncategorized ? `, ${r.uncategorized} bez kategorii` : '') +
            (r.skipped ? ` · ${r.skipped} już było` : ''),
        })
    } catch (e) {
      setMsg({ text: 'Nie udało się odczytać pliku: ' + (e as Error).message, error: true })
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  return (
    <>
      <button className={compact ? 'btn small-btn' : 'btn'} onClick={() => input.current?.click()} title="Importuj płatności zapisane przez skrót Apple Wallet">
        <IconWallet />
        {compact ? 'Wallet' : 'Importuj płatności z Wallet'}
      </button>
      <input ref={input} type="file" accept=".txt,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      {msg && (
        <div className={'toast' + (msg.error ? ' err' : '')} role="status" onClick={() => setMsg(null)}>
          {msg.text}
        </div>
      )}
    </>
  )
}
