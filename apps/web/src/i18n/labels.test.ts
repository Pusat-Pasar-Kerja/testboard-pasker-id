import { titleCase } from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import en from './locales/en/common.json'
import id from './locales/id/common.json'
import { isLabelText, isQuestionTitle, localeTexts } from './labels'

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

  it.each([
    ['en', en, id],
    ['id', id, en],
  ] as const)('keeps a label a label in %s, however long it gets', (locale, texts, others) => {
    const mine = new Map(localeTexts(texts))
    const wrong = localeTexts(others)
      .filter(([path, value]) => isLabelText(path, value))
      .map(([path]) => [path, mine.get(path) ?? ''] as const)
      .filter(([path, value]) => isLabelText(path, value, { maxWords: Infinity }))
      .filter(([, value]) => titleCase(value, locale) !== value)
      .map(([path, value]) => `${path}: "${value}" -> "${titleCase(value, locale)}"`)
    expect(wrong).toEqual([])
  })

  it.each([
    ['id', id],
    ['en', en],
  ] as const)('every %s dialog title that asks is a title too', (locale, texts) => {
    const titles = localeTexts(texts).filter(([path, value]) => isQuestionTitle(path, value))
    expect(titles.length).toBeGreaterThan(30)
    const wrong = titles
      .filter(([, value]) => titleCase(value, locale) !== value)
      .map(([path, value]) => `${path}: "${value}" -> "${titleCase(value, locale)}"`)
    expect(wrong).toEqual([])
  })

  it('tells labels from sentences', () => {
    expect(isLabelText('share.create', 'Buat Tautan Pendek')).toBe(true)
    expect(isLabelText('share.copied', 'Tautan disalin.')).toBe(false)
    expect(isLabelText('share.intro', 'Tautan pendek dan QR')).toBe(false)
    expect(isLabelText('pages.projects.cases_other', '{{count}} skenario uji')).toBe(false)
    expect(isLabelText('form.required', 'Wajib diisi')).toBe(false)
    expect(isLabelText('login.errors.invalid', 'Tidak valid')).toBe(false)
    expect(isLabelText('pages.importJob.counts.invalid', 'Tidak valid')).toBe(true)
    expect(isLabelText('pages.reports.col.passRate', '% sesuai')).toBe(true)
    expect(isLabelText('public.steps.scan.title', 'Pindai kartu meja')).toBe(true)
    expect(isLabelText('public.casesToggle_other', 'Lihat {{count}} skenario')).toBe(true)
    expect(isLabelText('audit.value.from', 'dari impor')).toBe(false)
    expect(isQuestionTitle('removal.project.title', 'Hapus Proyek {{name}}?')).toBe(true)
    expect(isQuestionTitle('easy.failed.what', 'Apa yang terjadi?')).toBe(false)
  })
})
