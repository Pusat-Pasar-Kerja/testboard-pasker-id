import { describe, expect, it } from 'vitest'
import { isNamedSheet, suggestSheetFeature } from './import.js'
import {
  compareNewestRows,
  DEV_PUBLIC_COLUMNS,
  DEV_PUBLIC_DEFAULT,
  DEV_PUBLIC_INTERNAL,
  devCodeFromText,
  devFeatureRecordSchema,
  devItemCode,
  devPercent,
  devPhaseGroups,
  devPublicColumnsSchema,
  devRowCreateSchema,
  devTargetText,
  featureNameKey,
  nextDevCode,
  parseDevDate,
  parseDevPercent,
  publicDevProject,
  type DevFeatureDto,
  type DevRowDto,
  type DevTests,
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
    const parsed = devRowCreateSchema.parse({
      module_id: '7',
      code: 'kh-dev-030',
      phase_label: '  ',
      progress_pct: 33.333,
    })
    expect(parsed).toMatchObject({
      module_id: '7',
      code: 'KH-DEV-030',
      phase_label: null,
      stage: 'BACKLOG',
      status: 'TODO',
      progress_pct: 33.33,
    })
  })

  it('records a new Fitur with its code in capitals and its name trimmed', () => {
    const parsed = devFeatureRecordSchema.parse({
      features: [{ module_code: 'kh-dev-015', name: ' Kalender Bursa Kerja ' }],
    })
    expect(parsed.features[0]).toMatchObject({
      module_code: 'KH-DEV-015',
      name: 'Kalender Bursa Kerja',
    })
    expect(() => devFeatureRecordSchema.parse({ features: [] })).toThrow()
  })
})

describe('QA % and UAT %', () => {
  const tests = (scenarios: number, qa: ResultCounts, uat: ResultCounts): DevTests => ({
    scenarios,
    qa,
    uat,
  })

  it("shows the team's number until the Fitur has a result of that kind", () => {
    const t = tests(6, counts({ total: 6 }), counts({ total: 6 }))
    expect(devPercent({ qa_pct: 90, uat_pct: null }, t, 'qa')).toEqual({
      value: 90,
      auto: false,
      passed: 0,
      total: 0,
    })
    expect(devPercent({ qa_pct: 90, uat_pct: null }, t, 'uat').value).toBeNull()
    expect(devPercent(null, t, 'qa').value).toBeNull()
  })

  it('works it out from the latest results once there is one: passed out of all scenarios', () => {
    const t = tests(
      10,
      counts({ total: 10, tried: 1, passed: 1 }),
      counts({ total: 10, tried: 5, passed: 4, failed: 1 }),
    )
    expect(devPercent({ qa_pct: 100, uat_pct: 0 }, t, 'uat')).toEqual({
      value: 40,
      auto: true,
      passed: 4,
      total: 10,
    })
    expect(devPercent({ qa_pct: 100, uat_pct: 0 }, t, 'qa')).toEqual({
      value: 10,
      auto: true,
      passed: 1,
      total: 10,
    })
  })

  it('never divides by zero: a Fitur without scenarios keeps the typed number', () => {
    const t = tests(0, counts({ tried: 1 }), counts({}))
    expect(devPercent({ qa_pct: 50, uat_pct: 20 }, t, 'qa')).toMatchObject({
      value: 50,
      auto: false,
    })
  })
})

const row = (code: string, phase: string | null, last: string | null = null): DevRowDto => ({
  id: code,
  module_id: '1',
  code,
  phase_label: phase,
  release_label: null,
  product_owner: null,
  priority: null,
  stage: 'BACKLOG',
  status: 'TODO',
  progress_pct: null,
  dev_pct: null,
  qa_pct: null,
  uat_pct: null,
  target_text: null,
  follow_up: null,
  last_update_on: last,
  updated_at: '2026-12-30T00:00:00.000Z',
})

const feature = (id: string, name: string, rows: DevRowDto[]): DevFeatureDto => ({
  module: { id, module_code: `F${id}`, name, description: null },
  dev_public: false,
  rows,
  tests: { scenarios: 0, qa: emptyCounts(), uat: emptyCounts() },
  phases: [],
})

describe('the menu groups', () => {
  it('orders the Phases as people count them; a Fitur without a row or Phase sits last', () => {
    const groups = devPhaseGroups([
      feature('1', 'Lowongan', [row('KH-DEV-010', 'Fase 10')]),
      feature('2', 'Autentikasi', []),
      feature('3', 'Kalender', [row('KH-DEV-002', 'Fase 2'), row('KH-DEV-007', ' Fase 2 ')]),
      feature('4', 'Konsol Admin', [row('KH-DEV-001', 'Fase 2'), row('KH-DEV-003', null)]),
    ])
    expect(groups.map((g) => [g.label, g.features.map((f) => f.module.name)])).toEqual([
      ['Fase 2', ['Konsol Admin', 'Kalender']],
      ['Fase 10', ['Lowongan']],
      [null, ['Autentikasi']],
    ])
  })
})

describe('the rows of one Fitur', () => {
  it('puts the newest first: the latest update, then the latest edit, then the higher ID', () => {
    const rows = [
      row('KH-DEV-005', 'Fase 2', '2026-07-06'),
      row('KH-DEV-007', 'Fase 2', '2026-09-24'),
      row('KH-DEV-009', 'Fase 2', null),
    ].sort(compareNewestRows)
    expect(rows.map((r) => r.code)).toEqual(['KH-DEV-007', 'KH-DEV-005', 'KH-DEV-009'])
    const same = [row('KH-DEV-006', 'Fase 2'), row('KH-DEV-008', 'Fase 2')].sort(compareNewestRows)
    expect(same.map((r) => r.code)).toEqual(['KH-DEV-008', 'KH-DEV-006'])
  })

  it('finds a Fitur by name without minding upper and lower case or spaces', () => {
    expect(featureNameKey('  Kalender   Bursa KERJA ')).toBe(featureNameKey('kalender bursa kerja'))
    expect(featureNameKey('Konsol Admin')).not.toBe(featureNameKey('Konsol Admins'))
  })
})

describe('the public progress table (ADR 0035)', () => {
  const project = { code: 'KH', name: 'Karirhub' }
  const shown = (id: string, name: string, rows: DevRowDto[]): DevFeatureDto => ({
    ...feature(id, name, rows),
    dev_public: true,
  })
  const full: DevRowDto = {
    ...row('KH-DEV-010', ' Fase 2 ', '2026-09-24'),
    release_label: 'Rilis Q4-2026',
    product_owner: 'Rina Contoh',
    priority: 'CRITICAL',
    stage: 'PRODUCTION',
    status: 'PRODUCTION',
    progress_pct: 80,
    dev_pct: 90,
    qa_pct: 70,
    uat_pct: 60,
    target_text: 'Desember 2026',
    follow_up: 'Catatan tim yang tidak boleh keluar',
  }

  it('shows only the Fitur that are switched on and have a row, in the order of their IDs', () => {
    const table = publicDevProject(project, DEV_PUBLIC_DEFAULT, [
      shown('1', 'Kalender', [full]),
      shown('2', 'Lowongan', [row('KH-DEV-9', 'Fase 1')]),
      shown('3', 'Belum Ada Baris', []),
      feature('4', 'Mati', [row('KH-DEV-001', 'Fase 1')]),
    ])
    expect(table?.project).toEqual(project)
    expect(table?.features.map((f) => [f.code, f.name])).toEqual([
      ['KH-DEV-9', 'Lowongan'],
      ['KH-DEV-010', 'Kalender'],
    ])
    expect(table?.counts).toEqual({ BACKLOG: 1, DEVELOPMENT: 0, PRODUCTION: 1 })
    expect(publicDevProject(project, DEV_PUBLIC_DEFAULT, [feature('4', 'Mati', [full])])).toBeNull()
  })

  it('keeps Product Owner and Prioritas in the workspace until someone switches them on', () => {
    const usual = publicDevProject(project, DEV_PUBLIC_DEFAULT, [shown('1', 'Kalender', [full])])
    expect(usual?.features).toEqual([
      {
        name: 'Kalender',
        code: 'KH-DEV-010',
        phase: 'Fase 2',
        release: 'Rilis Q4-2026',
        stage: 'PRODUCTION',
        status: 'PRODUCTION',
        progress: 80,
        target: 'Desember 2026',
        dev: 90,
        qa: 70,
        uat: 60,
      },
    ])
    for (const column of DEV_PUBLIC_INTERNAL) expect(DEV_PUBLIC_DEFAULT).not.toContain(column)
    const both = publicDevProject(project, DEV_PUBLIC_INTERNAL, [shown('1', 'Kalender', [full])])
    expect(both?.features).toEqual([
      { name: 'Kalender', owner: 'Rina Contoh', priority: 'CRITICAL' },
    ])
  })

  it('sends nothing of a column that is off, and never the follow-up notes', () => {
    const one = publicDevProject(project, ['progress', 'phase'], [shown('1', 'Kalender', [full])])
    expect(one?.columns).toEqual(['phase', 'progress'])
    expect(one?.features).toEqual([{ name: 'Kalender', phase: 'Fase 2', progress: 80 }])
    // The stage is off, so its totals stay home as well.
    expect(one?.counts).toBeNull()
    const names = publicDevProject(project, [], [shown('1', 'Kalender', [full])])
    expect(names?.features).toEqual([{ name: 'Kalender' }])
    const all = publicDevProject(project, DEV_PUBLIC_COLUMNS, [shown('1', 'Kalender', [full])])
    expect(JSON.stringify(all)).not.toContain('Catatan tim')
  })

  it('takes the newest row of a Fitur, and its QA % and UAT % from the results', () => {
    const tests: DevTests = {
      scenarios: 4,
      qa: counts({ total: 4, tried: 2, passed: 1, failed: 1 }),
      uat: counts({ total: 4, tried: 4, passed: 3, failed: 1 }),
    }
    const rows = [row('KH-DEV-002', 'Fase 1', '2026-07-01'), full].sort(compareNewestRows)
    const table = publicDevProject(
      project,
      ['code', 'qa', 'uat'],
      [{ ...shown('1', 'Kalender', rows), tests }],
    )
    expect(table?.features).toEqual([{ name: 'Kalender', code: 'KH-DEV-010', qa: 25, uat: 75 }])
  })

  it('reads the chosen columns once each, in the order of the workbook', () => {
    expect(devPublicColumnsSchema.parse({ columns: ['uat', 'code', 'uat', 'phase'] })).toEqual({
      columns: ['code', 'phase', 'uat'],
    })
    expect(devPublicColumnsSchema.parse({ columns: [] })).toEqual({ columns: [] })
    for (const wrong of ['follow_up', 'name', 'uat_pct']) {
      expect(devPublicColumnsSchema.safeParse({ columns: [wrong] }).success).toBe(false)
    }
  })
})

describe('the Fitur an import sheet stands for (ADR 0030)', () => {
  const recorded = [
    { module_code: 'LOKER', name: 'Lowongan Kerja' },
    { module_code: 'PROFIL', name: 'Profil Pencari Kerja' },
  ]

  it('picks a recorded Fitur by its name or by the code made from the sheet name', () => {
    expect(suggestSheetFeature('  lowongan  kerja ', 'XLSX', recorded)).toBe('LOKER')
    expect(suggestSheetFeature('Profil', 'XLSX', recorded)).toBe('PROFIL')
    expect(suggestSheetFeature('Lowongan Kerja', 'CSV', recorded)).toBe('LOKER')
  })

  it('suggests a new code only for an Excel sheet with a real name', () => {
    expect(suggestSheetFeature('Lapor Loker', 'XLSX', recorded)).toBe('LL')
    expect(suggestSheetFeature('CSV', 'CSV', recorded)).toBe('')
    expect(suggestSheetFeature('JSON', 'JSON', [])).toBe('')
    expect(suggestSheetFeature('Sheet1', 'XLSX', [])).toBe('')
    expect(suggestSheetFeature('Lembar 2', 'XLSX', [])).toBe('')
    expect(isNamedSheet('Lapor Loker', 'XLSX')).toBe(true)
    expect(isNamedSheet('Sheet', 'XLSX')).toBe(false)
    expect(isNamedSheet('  ', 'XLSX')).toBe(false)
  })
})
