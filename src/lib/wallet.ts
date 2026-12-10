import { sha256Hex } from './crypto'
import { parseLooseDate, today } from './dates'
import { parseAmount } from './money'

/**
 * Jedna linia zapisana przez skrót iOS po płatności w Apple Wallet:
 *   data|kwota|sprzedawca|karta
 * np. „2026-12-10T12:34:56+01:00|12,50 zł|BIEDRONKA 1234|Visa mBank”
 */
export interface WalletEntry {
  id: string
  line: string
  date: string
  amount: number
  merchant: string
  card: string
}

export async function parseWalletLine(raw: string): Promise<WalletEntry | null> {
  const line = raw.trim()
  if (!line || line.startsWith('#')) return null
  const [dateRaw = '', amountRaw = '', merchant = '', card = ''] = line.split('|').map((p) => p.trim())
  const amount = parseAmount(amountRaw)
  if (amount === null || amount === 0) return null
  // Id wynika z treści linii, więc import tej samej linii na dwóch urządzeniach
  // daje ten sam rekord, a nie duplikat.
  const id = 'w-' + (await sha256Hex(line)).slice(0, 24)
  return { id, line, date: parseLooseDate(dateRaw) ?? today(), amount, merchant, card }
}

export async function parseWalletInbox(text: string): Promise<WalletEntry[]> {
  const out: WalletEntry[] = []
  for (const l of text.split(/\r?\n/)) {
    const e = await parseWalletLine(l)
    if (e) out.push(e)
  }
  return out
}
