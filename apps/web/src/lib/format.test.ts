import { describe, expect, it } from 'vitest'
import { createI18n } from '../i18n'
import { formatDateTime, formatPeriod } from './format'

describe('formatDateTime', () => {
  it('renders UTC timestamps in Asia/Jakarta (UTC+7) with a zone label', () => {
    const iso = '2026-11-20T01:02:03.000Z' // 08:02:03 WIB
    const id = formatDateTime(iso, 'id')
    const en = formatDateTime(iso, 'en')
    expect(id).toMatch(/08[.:]02[.:]03/)
    expect(en).toMatch(/08:02:03/)
    expect(id).toMatch(/2026/)
    expect(en).toMatch(/GMT\+7|WIB/)
  })

  it('returns the raw value for an invalid date instead of throwing', () => {
    expect(formatDateTime('not-a-date', 'id')).toBe('not-a-date')
  })
})

describe('formatPeriod', () => {
  const i18n = createI18n('id')
  const id = i18n.getFixedT('id')
  const en = i18n.getFixedT('en')
  const plain = (text: string | null) => text?.replace(/\s/g, ' ')

  it('writes both days, and a single day only once', () => {
    expect(plain(formatPeriod(id, '2026-11-09', '2026-11-12', 'id'))).toBe(
      '9 Nov 2026 – 12 Nov 2026',
    )
    expect(plain(formatPeriod(id, '2026-07-30', '2026-07-30', 'id'))).toBe('30 Jul 2026')
  })

  it('says an open end in words', () => {
    expect(plain(formatPeriod(id, '2026-11-09', null, 'id'))).toBe('Mulai 9 Nov 2026')
    expect(plain(formatPeriod(id, null, '2026-11-12', 'id'))).toBe('Sampai 12 Nov 2026')
    expect(plain(formatPeriod(en, '2026-11-09', null, 'en'))).toBe('From 9 Nov 2026')
    expect(plain(formatPeriod(en, undefined, '2026-11-12', 'en'))).toBe('Until 12 Nov 2026')
  })

  it('says nothing without a day', () => {
    expect(formatPeriod(id, null, null, 'id')).toBeNull()
  })

  it('never breaks a date over two lines', () => {
    expect(formatPeriod(id, '2026-11-09', '2026-11-12', 'id')?.split(' ')).toHaveLength(3)
  })
})
