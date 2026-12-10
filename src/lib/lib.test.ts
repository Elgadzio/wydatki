import { describe, expect, it } from 'vitest'
import { decryptJSON, deriveKey, encryptJSON, newSalt } from './crypto'
import { parseLooseDate, shiftMonth } from './dates'
import { parseAmount } from './money'
import { matchRule, merchantKey } from './rules'
import { parseWalletInbox, parseWalletLine } from './wallet'

describe('parseAmount', () => {
  it.each([
    ['12,50 zł', 1250],
    ['PLN 1 234.56', 123456],
    ['1 234,56 zł', 123456],
    ['1.234,56', 123456],
    ['-45,00', 4500],
    ['7', 700],
    ['0,99', 99],
    ['1,234', 123400],
    ['zł', null],
  ])('%s → %s', (input, expected) => expect(parseAmount(input)).toBe(expected))
})

describe('daty', () => {
  it('przesuwa miesiące przez granicę roku', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
  it('czyta różne formaty dat ze skrótów', () => {
    expect(parseLooseDate('2026-12-10T12:34:56+01:00')).toBe('2026-12-10')
    expect(parseLooseDate('10.12.2026, 12:34')).toBe('2026-12-10')
    expect(parseLooseDate('bzdura')).toBeNull()
  })
})

describe('wallet', () => {
  it('parsuje linię i daje stabilne id', async () => {
    const line = '2026-12-10T12:34:56+01:00|12,50 zł|BIEDRONKA 1234|Visa mBank'
    const a = await parseWalletLine(line)
    const b = await parseWalletLine(line)
    expect(a).toMatchObject({ date: '2026-12-10', amount: 1250, merchant: 'BIEDRONKA 1234', card: 'Visa mBank' })
    expect(a!.id).toBe(b!.id)
  })
  it('pomija komentarze, puste i błędne linie', async () => {
    const list = await parseWalletInbox('# nagłówek\n\n2026-12-01|9,99 zł|Żabka|Visa\nzła linia\n')
    expect(list).toHaveLength(1)
  })
})

describe('reguły', () => {
  it('wyciąga klucz sprzedawcy bez numerów sklepu', () => {
    expect(merchantKey('BIEDRONKA 1234 WARSZAWA')).toBe('biedronka warszawa')
    expect(merchantKey('ZABKA Z1234 K.1')).toBe('zabka z1234')
  })
  it('dłuższy wzorzec wygrywa', () => {
    const rules = [
      { id: '1', updatedAt: 0, pattern: 'orlen', categoryId: 'paliwo' },
      { id: '2', updatedAt: 0, pattern: 'orlen stop cafe', categoryId: 'restauracje' },
    ]
    expect(matchRule(rules, 'ORLEN STOP CAFE 12')?.categoryId).toBe('restauracje')
    expect(matchRule(rules, 'ORLEN STACJA 99')?.categoryId).toBe('paliwo')
  })
})

describe('szyfrowanie', () => {
  it('szyfruje i odszyfrowuje; złe hasło nie działa', async () => {
    const salt = newSalt()
    const key = await deriveKey('poprawne-haslo-123', salt)
    const env = await encryptJSON(key, { a: 1, txt: 'zażółć' })
    expect(env.ct).not.toContain('zażółć')
    expect(await decryptJSON(key, env)).toEqual({ a: 1, txt: 'zażółć' })
    const wrong = await deriveKey('zle-haslo-12345', salt)
    await expect(decryptJSON(wrong, env)).rejects.toThrow()
  })
})
