import { describe, expect, it } from 'vitest'
import { createI18n } from '.'
import { DOT } from '../lib/format'
import en from './locales/en/common.json'
import id from './locales/id/common.json'

function flatten(value: unknown, prefix = ''): Record<string, string> {
  if (typeof value === 'string') return { [prefix]: value }
  return Object.entries(value as Record<string, unknown>).reduce<Record<string, string>>(
    (acc, [key, child]) => ({ ...acc, ...flatten(child, prefix ? `${prefix}.${key}` : key) }),
    {},
  )
}

describe('translations (TB-I18N-001)', () => {
  const idKeys = flatten(id)
  const enKeys = flatten(en)

  it('Indonesian and English define exactly the same keys', () => {
    expect(Object.keys(enKeys).sort()).toEqual(Object.keys(idKeys).sort())
  })

  it('has no empty labels', () => {
    for (const [key, text] of [...Object.entries(idKeys), ...Object.entries(enKeys)]) {
      expect(text.trim(), key).not.toBe('')
    }
  })

  it('keeps interpolation placeholders identical in both languages', () => {
    const placeholders = (text: string) => (text.match(/{{\s*\w+\s*}}/g) ?? []).sort()
    for (const key of Object.keys(idKeys)) {
      expect(placeholders(enKeys[key] ?? ''), key).toEqual(placeholders(idKeys[key] ?? ''))
    }
  })

  // A line that wraps on a phone never starts with the dot.
  it('keeps the dot between two facts with the fact before it', () => {
    const t = createI18n('id').getFixedT('id')
    expect(t('pages.imports.rowsSummary', { total: 9, valid: 8, invalid: 1 })).toBe(
      `9 baris${DOT}8 valid${DOT}1 tidak valid`,
    )
  })

  // Plain words replace the blueprint labels (doc 10):
  // the same three answers as at the workshop tables.
  it('uses the plain status words everywhere', () => {
    expect(idKeys['codes.execution.PASSED']).toBe('Sesuai')
    expect(idKeys['codes.execution.FAILED']).toBe('Tidak Sesuai')
    expect(idKeys['codes.execution.NOT_RUN']).toBe('Belum Dicoba')
    expect(enKeys['codes.defectStatus.READY_FOR_RETEST']).toBe('Ready to Retest')
  })
})
