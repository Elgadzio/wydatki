import { db, save } from './db'
import type { Rule } from './types'

/** Normalizuje nazwę sprzedawcy: „BIEDRONKA 1234 WARSZAWA” → „biedronka 1234 warszawa”. */
export function normalizeMerchant(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Klucz reguły: pierwsze „znaczące” słowo, bez numerów sklepów. */
export function merchantKey(s: string): string {
  const words = normalizeMerchant(s)
    .split(/[\s*#/,.-]+/)
    .filter((w) => w.length > 1 && !/^\d+$/.test(w))
  return words.slice(0, 2).join(' ')
}

export function matchRule(rules: Rule[], merchant: string): Rule | undefined {
  const m = normalizeMerchant(merchant)
  // Dłuższy wzorzec jest bardziej szczegółowy, więc ma pierwszeństwo.
  return rules
    .filter((r) => !r.deleted && r.pattern && m.includes(r.pattern))
    .sort((a, b) => b.pattern.length - a.pattern.length)[0]
}

export async function categorize(merchant: string | undefined): Promise<string | null> {
  if (!merchant) return null
  const rules = await db.rules.toArray()
  return matchRule(rules, merchant)?.categoryId ?? null
}

/** Uczy się z ręcznej zmiany kategorii: zapamiętuje sprzedawcę → kategorię. */
export async function learn(merchant: string | undefined, categoryId: string | null): Promise<void> {
  if (!merchant || !categoryId) return
  const pattern = merchantKey(merchant)
  if (!pattern) return
  const id = `rule-${pattern}`
  const existing = await db.rules.get(id)
  if (existing && !existing.deleted && existing.categoryId === categoryId) return
  await save<Rule>('rules', { id, pattern, categoryId, updatedAt: 0 })
}
