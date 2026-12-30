import {
  CODE_LABELS,
  DEV_ITEM_COLUMNS,
  SCENARIO_COLUMNS,
  codeFromLabel,
  devCodeFromText,
  parseCsv,
  readTransferSheet,
  type Locale,
} from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import { createI18n } from '../../i18n'
import { guidePrompts, type PromptId } from './ai-prompts'

/** The line of a prompt that lists the columns, i.e. the header row the answer must start with. */
function headerLine(text: string, first: string): string {
  const line = text.split('\n').find((l) => l.startsWith(`${first}, `))
  if (!line) throw new Error(`no column line starting with ${first}`)
  return line
}

describe.each<Locale>(['id', 'en'])('guide prompts (%s)', (locale) => {
  const i18n = createI18n(locale)
  const prompts = guidePrompts(i18n.t, locale)
  const text = (id: PromptId) => prompts.find((p) => p.id === id)!.text

  it('fills in every placeholder', () => {
    for (const prompt of prompts) {
      for (const part of [prompt.title, prompt.use, prompt.where, prompt.text]) {
        expect(part).not.toMatch(/\{\{|\}\}/)
        expect(part.trim()).not.toBe('')
      }
    }
  })

  it('asks for a scenario header row and values the import understands', () => {
    const header = headerLine(text('scenarios'), SCENARIO_COLUMNS[0].header[locale])
    // How a chat answer often writes it: quoted, with a space after each comma.
    const csv = `${header}\n"", "Masuk dengan data benar", "Pencari Kerja A", "", "1. Buka\n2. Masuk", "Berhasil masuk.", "${CODE_LABELS.casePriority[locale].MUST_HAVE}", "${CODE_LABELS.testType[locale].POSITIVE}", "", "", "${CODE_LABELS.caseStatus[locale].DRAFT}"`
    const read = readTransferSheet(SCENARIO_COLUMNS, parseCsv(csv))
    expect(read?.columns).toHaveLength(11)
    const row = read!.rows[0]!.values
    expect(row.code).toBeUndefined()
    expect(row.steps).toBe('1. Buka\n2. Masuk')
    expect(codeFromLabel('casePriority', row.priority)).toBe('MUST_HAVE')
    expect(codeFromLabel('testType', row.type)).toBe('POSITIVE')
    expect(codeFromLabel('caseStatus', row.status)).toBe('DRAFT')
  })

  it('asks for workbook columns and words the import understands', () => {
    const header = headerLine(text('workbook'), DEV_ITEM_COLUMNS[0].header[locale])
    const read = readTransferSheet(
      DEV_ITEM_COLUMNS,
      parseCsv(`${header}\n"KH-DEV-023", "Fase 2", "Notifikasi Lamaran"`),
    )
    // Every column except the linked features, which the team links in TestBoard.
    expect(read?.columns).toHaveLength(DEV_ITEM_COLUMNS.length - 1)
    expect(read?.columns).not.toContain('features')
    for (const [kind, sample] of [
      ['stage', 'Development'],
      ['status', 'Waiting for Release'],
      ['priority', 'High'],
    ] as const) {
      expect(text('workbook')).toContain(sample)
      expect(devCodeFromText(kind, sample)).not.toBeNull()
    }
  })
})
