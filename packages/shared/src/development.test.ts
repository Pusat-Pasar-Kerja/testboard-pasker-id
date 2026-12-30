import { describe, expect, it } from 'vitest'
import {
  devCodeFromText,
  devItemCode,
  devItemCreateSchema,
  devPercent,
  devPhaseGroups,
  devTargetText,
  nextDevCode,
  parseDevDate,
  parseDevPercent,
  sumDevTests,
  type DevItemFeatureDto,
} from './development.js'
import { emptyCounts, type ResultCounts } from './workshop.js'

const counts = (values: Partial<ResultCounts>): ResultCounts => ({ ...emptyCounts(), ...values })

describe('workbook cells', () => {
  it('reads stages, statuses and priorities as the workbook, the labels or the codes write them', () => {
    expect(devCodeFromText('stage', 'Production')).toBe('PRODUCTION')
    expect(devCodeFromText('stage', 'Sudah Rilis')).toBe('PRODUCTION')
    expect(devCodeFromText('status', 'Waiting for Release')).toBe('WAITING_RELEASE')
    expect(devCodeFromText('status', 'in progress')).toBe('ON_PROGRESS')
    expect(devCodeFromText('status', 'BUG_FIXING')).toBe('BUG_FIXING')
    expect(devCodeFromText('priority', 'segera')).toBe('CRITICAL')
    expect(devCodeFromText('priority', '  ')).toBeNull()
    expect(devCodeFromText('stage', 'Selesai Entah Kapan')).toBeNull()
  })

  it('reads the last update as a date, in the ways people type one', () => {
    expect(parseDevDate('2026-09-24')).toBe('2026-09-24')
    expect(parseDevDate('2026-09-24 00:00:00')).toBe('2026-09-24')
    expect(parseDevDate('24/09/2026')).toBe('2026-09-24')
    expect(parseDevDate('24 September 2026')).toBe('2026-09-24')
    expect(parseDevDate('3 Agu 2026')).toBe('2026-08-03')
    expect(parseDevDate('31/02/2026')).toBeNull()
    expect(parseDevDate('minggu depan')).toBeNull()
    expect(parseDevDate('')).toBeNull()
  })

  it('keeps the target as the team wrote it, and spells out a date cell', () => {
    expect(devTargetText('Desember 2026')).toBe('Desember 2026')
    expect(devTargetText('2026-07-20')).toBe('20 Juli 2026')
    expect(devTargetText('   ')).toBeNull()
  })

  it('reads a percentage, and refuses anything outside 0 to 100', () => {
    expect(parseDevPercent('80')).toBe(80)
    expect(parseDevPercent('80,5')).toBe(80.5)
    expect(parseDevPercent('66.666%')).toBe(66.67)
    expect(parseDevPercent('')).toBeNull()
    expect(parseDevPercent('120')).toBe('INVALID')
    expect(parseDevPercent('-1')).toBe('INVALID')
    expect(parseDevPercent('banyak')).toBe('INVALID')
  })

  it('takes a code in capitals, and finds the next free one', () => {
    expect(devItemCode(' kh-dev-001 ')).toBe('KH-DEV-001')
    expect(devItemCode('KH DEV 1')).toBeNull()
    expect(nextDevCode(['KH-DEV-002', 'KH-DEV-022', 'KH-DEV-010'])).toBe('KH-DEV-023')
    expect(nextDevCode(['DEV-9', 'DEV-10'])).toBe('DEV-11')
    expect(nextDevCode([])).toBe('DEV-001')
  })

  it('stores the code in capitals and an empty optional field as nothing', () => {
    const parsed = devItemCreateSchema.parse({
      code: 'kh-dev-030',
      title: ' Kalender Bursa Kerja ',
      phase_label: '  ',
      stage: 'BACKLOG',
      status: 'TODO',
      progress_pct: 33.333,
    })
    expect(parsed).toMatchObject({
      code: 'KH-DEV-030',
      title: 'Kalender Bursa Kerja',
      phase_label: null,
      progress_pct: 33.33,
    })
  })
})

describe('QA % and UAT %', () => {
  const feature = (scenarios: number, qa: ResultCounts, uat: ResultCounts): DevItemFeatureDto => ({
    module: { id: '1', module_code: 'AUTH', name: 'Autentikasi' },
    scenarios,
    qa,
    uat,
    phases: [],
  })

  it('shows the typed number until the linked features have a result of that kind', () => {
    const tests = sumDevTests([feature(6, counts({ total: 6 }), counts({ total: 6 }))])
    expect(devPercent({ qa_pct: 90, uat_pct: null, tests }, 'qa')).toEqual({
      value: 90,
      auto: false,
      passed: 0,
      total: 0,
    })
    expect(devPercent({ qa_pct: 90, uat_pct: null, tests }, 'uat').value).toBeNull()
  })

  it('works it out from the latest results once there is one: passed out of all scenarios', () => {
    const tests = sumDevTests([
      feature(6, counts({ total: 6 }), counts({ total: 6, tried: 5, passed: 4, failed: 1 })),
      feature(4, counts({ total: 4, tried: 1, passed: 1 }), counts({ total: 4 })),
    ])
    expect(tests.scenarios).toBe(10)
    expect(devPercent({ qa_pct: 100, uat_pct: 0, tests }, 'uat')).toEqual({
      value: 40,
      auto: true,
      passed: 4,
      total: 10,
    })
    expect(devPercent({ qa_pct: 100, uat_pct: 0, tests }, 'qa')).toEqual({
      value: 10,
      auto: true,
      passed: 1,
      total: 10,
    })
  })

  it('never divides by zero: features without scenarios keep the typed number', () => {
    const tests = sumDevTests([feature(0, counts({ tried: 1 }), counts({}))])
    expect(devPercent({ qa_pct: 50, uat_pct: 20, tests }, 'qa')).toMatchObject({
      value: 50,
      auto: false,
    })
  })
})

describe('the menu groups', () => {
  it('orders the Phases as people count them, rows without one last', () => {
    const groups = devPhaseGroups([
      { code: 'KH-DEV-010', phase_label: 'Fase 10' },
      { code: 'KH-DEV-003', phase_label: null },
      { code: 'KH-DEV-002', phase_label: 'Fase 2' },
      { code: 'KH-DEV-001', phase_label: ' Fase 2 ' },
    ])
    expect(groups.map((g) => [g.label, g.items.map((i) => i.code)])).toEqual([
      ['Fase 2', ['KH-DEV-001', 'KH-DEV-002']],
      ['Fase 10', ['KH-DEV-010']],
      [null, ['KH-DEV-003']],
    ])
  })
})
