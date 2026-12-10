const fmt = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' })
const fmtShort = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 })

/** Grosze → „1 234,56 zł”. */
export function formatMoney(grosze: number): string {
  return fmt.format(grosze / 100)
}

/** Grosze → „1 235” (do osi i etykiet wykresów). */
export function formatShort(grosze: number): string {
  return fmtShort.format(Math.round(grosze / 100))
}

/**
 * Zamienia tekst kwoty na grosze. Radzi sobie z formatami, które zwracają
 * Skróty iOS i banki: „12,50 zł”, „PLN 1 234.56”, „-45,00”, „1.234,56”.
 * Zwraca wartość bezwzględną; null, jeśli nie da się odczytać.
 */
export function parseAmount(input: string): number | null {
  let s = input.replace(/[\s  ]/g, '').replace(/[^\d.,-]/g, '').replace(/-/g, '')
  if (!s) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    // Separator dziesiętny to ten, który występuje później.
    const dec = lastComma > lastDot ? ',' : '.'
    const thou = dec === ',' ? '.' : ','
    s = s.split(thou).join('').replace(dec, '.')
  } else if (lastComma >= 0) {
    const decimals = s.length - lastComma - 1
    s = decimals === 3 && s.indexOf(',') === lastComma && s.length > 4 ? s.replace(',', '') : s.replace(/,/g, '.')
  } else if (lastDot >= 0) {
    const decimals = s.length - lastDot - 1
    if (decimals === 3 && s.indexOf('.') === lastDot && s.length > 4) s = s.replace('.', '')
  }
  const value = Number(s)
  if (!Number.isFinite(value)) return null
  return Math.round(Math.abs(value) * 100)
}
