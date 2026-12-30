import { titleCase } from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import en from './locales/en/common.json'
import id from './locales/id/common.json'
import { isLabelText, localeTexts } from './labels'

/**
 * Short labels (titles, menus, tabs, buttons, field labels, badges, empty-state titles) are
 * written in Title Case (EN) and PUEBI title capitals (ID); sentences keep sentence case.
 */
describe('label capitals', () => {
  it.each([
    ['id', id],
    ['en', en],
  ] as const)('every %s label is written through titleCase()', (locale, texts) => {
    const wrong = localeTexts(texts)
      .filter(([path, value]) => isLabelText(path, value))
      .filter(([, value]) => titleCase(value, locale) !== value)
      .map(([path, value]) => `${path}: "${value}" -> "${titleCase(value, locale)}"`)
    expect(wrong).toEqual([])
  })

  it('keeps a label a label in English, however long the translation gets', () => {
    const english = new Map(localeTexts(en))
    const wrong = localeTexts(id)
      .filter(([path, value]) => isLabelText(path, value))
      .map(([path]) => [path, english.get(path) ?? ''] as const)
      .filter(([path, value]) => isLabelText(path, value, { maxWords: Infinity }))
      .filter(([, value]) => titleCase(value, 'en') !== value)
      .map(([path, value]) => `${path}: "${value}" -> "${titleCase(value, 'en')}"`)
    expect(wrong).toEqual([])
  })

  it('tells labels from sentences', () => {
    expect(isLabelText('share.create', 'Buat Tautan Pendek')).toBe(true)
    expect(isLabelText('share.copied', 'Tautan disalin.')).toBe(false)
    expect(isLabelText('share.intro', 'Tautan pendek dan QR')).toBe(false)
    expect(isLabelText('pages.projects.cases_other', '{{count}} skenario uji')).toBe(false)
    expect(isLabelText('form.required', 'Wajib diisi')).toBe(false)
    expect(isLabelText('audit.value.from', 'dari impor')).toBe(false)
  })
})
