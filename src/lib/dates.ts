const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function today(): string {
  return toISODate(new Date())
}

/** „2026-12” */
export function monthKey(date: string): string {
  return date.slice(0, 7)
}

export function currentMonth(): string {
  return monthKey(today())
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const MONTHS = [
  'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec',
  'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień',
]
export const MONTHS_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export function dayLabel(date: string): string {
  const d = new Date(date + 'T12:00:00')
  return d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Odczytuje datę ze Skrótów (ISO 8601 lub inny format rozumiany przez Date). */
export function parseLooseDate(input: string): string | null {
  const s = input.trim()
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const pl = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/)
  if (pl) return `${pl[3]}-${pad(Number(pl[2]))}-${pad(Number(pl[1]))}`
  const t = Date.parse(s)
  return Number.isNaN(t) ? null : toISODate(new Date(t))
}
