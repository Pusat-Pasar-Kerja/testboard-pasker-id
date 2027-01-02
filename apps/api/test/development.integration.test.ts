import {
  DEV_PUBLIC_COLUMNS,
  DEV_PUBLIC_DEFAULT,
  devPercent,
  type DevFeatureDto,
  type PublicDevProjectDto,
} from '@testboard/shared'
import mysql from 'mysql2/promise'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execute, insertedId, select } from '../src/db/tx.js'
import { readWorkbook } from '../src/imports/xlsx.js'
import { readCnf, TEST_DATABASE } from './support/global-setup.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'
import { buildXlsx, type Cell } from './support/xlsx-fixture.js'

/**
 * Pengembangan (ADR 0030, owner's correction of 30 Dec 2026): every Fitur of the project is
 * recorded here first and is the same Fitur as in a Fase; each row of the team's progress
 * workbook is progress of one Fitur. Every member reads it; the leads record Fitur, add, change
 * and delete rows and choose what the public home page shows; QA % and UAT % come from the
 * Fitur's own scenarios; the workbook is imported as it is and downloaded with the same columns.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let tester: Client
const P = () => `/projects/${project.code}`

const todayWib = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
const serial = (y: number, m: number, d: number) =>
  (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000

async function useProject(role: 'QA_LEAD' | 'ADMIN') {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, role)
  lead = new Client(h)
  await lead.login(admin.email)
  const person = await createUser(h.pool, { name: 'Budi Penguji' })
  await addMember(h.pool, project.id, person.id, 'TESTER')
  tester = new Client(h)
  await tester.login(person.email)
}

async function phase(code: string, title: string) {
  const res = await lead.post(`${P()}/cycles`, { cycle_code: code, title, status_code: 'ACTIVE' })
  expect(res.status).toBe(201)
  return res.json.id as string
}

async function record(code: string, name: string) {
  const res = await lead.post(`${P()}/development/features`, {
    features: [{ module_code: code, name }],
  })
  expect(res.status).toBe(201)
  return (res.json as DevFeatureDto[])[0]!.module.id
}

async function scenario(moduleCode: string, title: string, cycleId: string) {
  const res = await lead.post(`${P()}/test-cases`, {
    module_code: moduleCode,
    cycle_id: cycleId,
    title,
    expected_result: 'Berhasil',
    case_status: 'READY',
  })
  expect(res.status).toBe(201)
  return res.json.id as string
}

/** A result without a UAT ("Tanpa UAT"). */
async function routine(caseId: string, status: 'PASSED' | 'FAILED') {
  const target = (await lead.post(`${P()}/test-cases/${caseId}/routine`, {})).json
  const body =
    status === 'FAILED'
      ? {
          result_status: 'FAILED',
          actual_result: 'Gagal',
          evidence: [await lead.proof(project.code)],
        }
      : { result_status: 'PASSED' }
  const res = await lead.post(`${P()}/run-cases/${target.run_case_id}/executions`, body)
  expect(res.status).toBe(201)
}

const features = async () => (await lead.get(`${P()}/development`)).json as DevFeatureDto[]
const one = async (id: string) =>
  (await lead.get(`${P()}/development/features/${id}`)).json as DevFeatureDto
const byCode = (list: DevFeatureDto[], code: string) =>
  list.find((f) => f.module.module_code === code)!

describe('a Fitur in Pengembangan', () => {
  let loker: string
  let gig: string
  let fase: string
  let firstRow: string
  let secondRow: string

  beforeAll(() => useProject('QA_LEAD'))

  it('is recorded by the leads, one or many at once, and read by every member', async () => {
    const denied = await tester.post(`${P()}/development/features`, {
      features: [{ module_code: 'X1', name: 'Tidak Boleh' }],
    })
    expect(denied.status).toBe(403)

    const made = await lead.post(`${P()}/development/features`, {
      features: [
        { module_code: 'loker', name: 'Lowongan Kerja', description: 'Cari dan simpan lowongan' },
        { module_code: 'GIG', name: 'Gig Workers' },
      ],
    })
    expect(made.status).toBe(201)
    const lokerDto = byCode(made.json, 'LOKER')
    expect(lokerDto).toMatchObject({
      module: { name: 'Lowongan Kerja', description: 'Cari dan simpan lowongan' },
      dev_public: false,
      rows: [],
      tests: { scenarios: 0 },
      // In no Fase yet: it waits in "Belum Masuk Fase".
      phases: [{ id: null, title: null }],
    })
    loker = lokerDto.module.id
    gig = byCode(made.json, 'GIG').module.id

    // A name or a code already recorded is refused for all of them, whatever the case and spaces.
    const twice = await lead.post(`${P()}/development/features`, {
      features: [
        { module_code: 'LOKER2', name: '  lowongan   KERJA ' },
        { module_code: 'gig', name: 'Pekerja Lepas' },
      ],
    })
    expect(twice.status).toBe(409)
    expect(twice.json.error.details).toEqual([
      { field: 'features.0.name', message: 'Already recorded as LOKER' },
      { field: 'features.1.module_code', message: 'Already used' },
    ])
    expect((await features()).map((f) => f.module.module_code).sort()).toEqual([
      'AUTH',
      'GIG',
      'LOKER',
    ])

    const seen = await tester.get(`${P()}/development`)
    expect(seen.status).toBe(200)
    expect(seen.json).toHaveLength(3)
    expect((await tester.get(`${P()}/development/features/${loker}`)).status).toBe(200)
    expect((await lead.get(`${P()}/development/features/999999`)).status).toBe(404)
  })

  it('joins a Fase only once it is recorded', async () => {
    fase = await phase('F-1', 'Fase 1')
    const unknown = await lead.post(`${P()}/phases/${fase}/features`, { module_ids: ['999999'] })
    expect(unknown.status).toBe(422)
    expect(unknown.json.error.details).toEqual([
      { field: 'module_ids', message: 'FEATURE_NOT_RECORDED' },
    ])
    expect(
      (await tester.post(`${P()}/phases/${fase}/features`, { module_ids: [loker] })).status,
    ).toBe(403)

    const added = await lead.post(`${P()}/phases/${fase}/features`, { module_ids: [loker, gig] })
    expect(added.status).toBe(201)
    expect((await one(loker)).phases).toEqual([{ id: fase, title: 'Fase 1' }])
    expect((await one(gig)).phases).toEqual([{ id: fase, title: 'Fase 1' }])
  })

  it('has progress rows that the leads add and change; the newest row comes first', async () => {
    const denied = await tester.post(`${P()}/development/rows`, { module_id: loker, code: 'X-1' })
    expect(denied.status).toBe(403)

    const created = await lead.post(`${P()}/development/rows`, {
      module_id: loker,
      code: 'kh-dev-001',
      phase_label: 'Fase 1',
      priority: 'CRITICAL',
      progress_pct: 80,
      qa_pct: 10,
      uat_pct: 5,
      last_update_on: '2026-09-24',
    })
    expect(created.status).toBe(201)
    const row = (created.json as DevFeatureDto).rows[0]!
    expect(row).toMatchObject({
      code: 'KH-DEV-001',
      module_id: loker,
      phase_label: 'Fase 1',
      priority: 'CRITICAL',
      stage: 'BACKLOG',
      status: 'TODO',
      progress_pct: 80,
      last_update_on: '2026-09-24',
    })
    firstRow = row.id
    // Without results of its scenarios, the team's numbers are shown.
    expect(devPercent(row, created.json.tests, 'qa')).toMatchObject({ value: 10, auto: false })
    expect(devPercent(row, created.json.tests, 'uat')).toMatchObject({ value: 5, auto: false })

    const again = await lead.post(`${P()}/development/rows`, { module_id: gig, code: 'KH-DEV-001' })
    expect(again.status).toBe(409)
    expect(again.json.error.details[0].field).toBe('code')
    const stray = await lead.post(`${P()}/development/rows`, {
      module_id: '999999',
      code: 'KH-DEV-009',
    })
    expect(stray.status).toBe(422)
    expect(stray.json.error.details).toEqual([{ field: 'module_id', message: 'Unknown feature' }])

    // A second release of the same Fitur; a new row is today's update.
    const later = await lead.post(`${P()}/development/rows`, {
      module_id: loker,
      code: 'KH-DEV-002',
      phase_label: 'Fase 2',
    })
    expect(later.status).toBe(201)
    expect(later.json.rows.map((r: { code: string }) => r.code)).toEqual([
      'KH-DEV-002',
      'KH-DEV-001',
    ])
    expect(later.json.rows[0].last_update_on).toBe(todayWib())
    secondRow = later.json.rows[0].id

    const changed = await lead.patch(`${P()}/development/rows/${firstRow}`, {
      status: 'BUG_FIXING',
      stage: 'PRODUCTION',
      follow_up: 'Perbaikan sebelum rilis',
      last_update_on: '2026-09-25',
    })
    expect(changed.status).toBe(200)
    expect(changed.json.rows.find((r: { id: string }) => r.id === firstRow)).toMatchObject({
      status: 'BUG_FIXING',
      stage: 'PRODUCTION',
      follow_up: 'Perbaikan sebelum rilis',
      last_update_on: '2026-09-25',
    })
    // An edit without a date is today's update.
    const edited = await lead.patch(`${P()}/development/rows/${firstRow}`, { dev_pct: 100 })
    expect(edited.json.rows.find((r: { id: string }) => r.id === firstRow)).toMatchObject({
      dev_pct: 100,
      last_update_on: todayWib(),
    })
    expect((await lead.patch(`${P()}/development/rows/${firstRow}`, { dev_pct: 101 })).status).toBe(
      422,
    )
    expect((await lead.patch(`${P()}/development/rows/${firstRow}`, {})).status).toBe(422)
    expect(
      (await tester.patch(`${P()}/development/rows/${firstRow}`, { status: 'QA' })).status,
    ).toBe(403)

    // A row moves to another Fitur and takes that Fitur's name.
    const moved = await lead.patch(`${P()}/development/rows/${secondRow}`, { module_id: gig })
    expect(moved.status).toBe(200)
    expect(moved.json.module.module_code).toBe('GIG')
    expect(moved.json.rows.map((r: { code: string }) => r.code)).toEqual(['KH-DEV-002'])
    expect((await one(loker)).rows.map((r) => r.code)).toEqual(['KH-DEV-001'])
  })

  it('counts QA % and UAT % from the latest results of its own scenarios', async () => {
    const cases = [
      await scenario('LOKER', 'Cari lowongan', fase),
      await scenario('LOKER', 'Simpan lowongan', fase),
      await scenario('LOKER', 'Lamar lowongan', fase),
      await scenario('LOKER', 'Batal melamar', fase),
    ]
    // Scenarios without any result yet: the team's numbers stay.
    let now = await one(loker)
    expect(now.tests.scenarios).toBe(4)
    expect(devPercent(now.rows[0]!, now.tests, 'qa')).toMatchObject({ value: 10, auto: false })

    // QA % from the results without a UAT: the latest attempt counts.
    await routine(cases[0]!, 'PASSED')
    await routine(cases[1]!, 'FAILED')
    await routine(cases[1]!, 'PASSED')
    await routine(cases[2]!, 'PASSED')
    await routine(cases[2]!, 'FAILED')
    now = await one(loker)
    expect(now.tests.qa).toMatchObject({ total: 4, passed: 2, failed: 1 })
    expect(devPercent(now.rows[0]!, now.tests, 'qa')).toEqual({
      value: 50,
      auto: true,
      passed: 2,
      total: 4,
    })
    // No result in a UAT yet: UAT % is still the team's number.
    expect(devPercent(now.rows[0]!, now.tests, 'uat')).toMatchObject({ value: 5, auto: false })

    // UAT % from the results in a UAT; the other Fitur is not counted.
    const uat = await lead.post(`${P()}/uats`, {
      cycle_id: fase,
      name: 'UAT Lowongan',
      module_ids: [loker],
    })
    expect(uat.status).toBe(201)
    await lead.post(`${P()}/runs/${uat.json.id}/status`, { status_code: 'ACTIVE' })
    const runCases = (await lead.get(`${P()}/runs/${uat.json.id}`)).json.run_cases as {
      run_case_id: string
    }[]
    const saved = await lead.post(`${P()}/run-cases/${runCases[0]!.run_case_id}/executions`, {
      result_status: 'PASSED',
    })
    expect(saved.status).toBe(201)
    now = await one(loker)
    expect(now.tests.uat).toMatchObject({ total: 4, passed: 1 })
    expect(devPercent(now.rows[0]!, now.tests, 'uat')).toMatchObject({ value: 25, auto: true })
    expect(now.tests.qa.passed).toBe(2)
    expect((await one(gig)).tests.scenarios).toBe(0)
  })

  it('shows on the public home page only when switched on, and only what may be shown', async () => {
    const anonymous = new Client(h)
    const shownOf = async () =>
      ((await anonymous.get('/public/development')).json as PublicDevProjectDto[]).find(
        (p) => p.project.code === project.code,
      )
    expect(await shownOf()).toBeUndefined()
    expect(
      (
        await tester.patch(`${P()}/development/public`, {
          module_ids: [loker],
          dev_public: true,
        })
      ).status,
    ).toBe(403)
    const unknown = await lead.patch(`${P()}/development/public`, {
      module_ids: [loker, '999999'],
      dev_public: true,
    })
    expect(unknown.status).toBe(422)

    const on = await lead.patch(`${P()}/development/public`, {
      module_ids: [loker, gig],
      dev_public: true,
    })
    expect(on.json).toEqual({ changed: 2 })
    const same = await lead.patch(`${P()}/development/public`, {
      module_ids: [loker, gig],
      dev_public: true,
    })
    expect(same.json).toEqual({ changed: 0 })
    expect((await one(loker)).dev_public).toBe(true)

    // Until an admin chooses: every column but Product Owner, Prioritas and Update Terakhir.
    const shown = await shownOf()
    expect(shown).toEqual({
      project: { code: project.code, name: `Project ${project.code}` },
      columns: DEV_PUBLIC_DEFAULT,
      counts: { BACKLOG: 1, DEVELOPMENT: 0, PRODUCTION: 1 },
      features: [
        {
          name: 'Lowongan Kerja',
          code: 'KH-DEV-001',
          phase: 'Fase 1',
          release: null,
          stage: 'PRODUCTION',
          status: 'BUG_FIXING',
          progress: 80,
          target: null,
          dev: 100,
          qa: 50,
          uat: 25,
        },
        {
          name: 'Gig Workers',
          code: 'KH-DEV-002',
          phase: 'Fase 2',
          release: null,
          stage: 'BACKLOG',
          status: 'TODO',
          progress: null,
          target: null,
          dev: null,
          qa: null,
          uat: null,
        },
      ],
    })

    await lead.patch(`${P()}/development/public`, { module_ids: [loker, gig], dev_public: false })
    expect(await shownOf()).toBeUndefined()
  })

  it('has an on/off switch for every public column; one that is off never leaves the server', async () => {
    const url = `${P()}/development/public-columns`
    expect((await tester.get(url)).status).toBe(403)
    expect((await tester.put(url, { columns: ['code'] })).status).toBe(403)
    expect((await new Client(h).get(url)).status).toBe(401)
    expect((await lead.get(url)).json).toEqual({ columns: DEV_PUBLIC_DEFAULT })
    // The team's notes are not a column, so nobody can switch them on.
    expect((await lead.put(url, { columns: ['code', 'follow_up'] })).status).toBe(422)
    expect((await lead.put(url, {})).status).toBe(422)

    await lead.patch(`${P()}/development/public`, { module_ids: [loker], dev_public: true })
    const shownOf = async () => {
      const res = await new Client(h).get('/public/development')
      return (res.json as PublicDevProjectDto[]).find((p) => p.project.code === project.code)
    }
    const some = await lead.put(url, { columns: ['progress', 'phase', 'phase'] })
    expect(some.status).toBe(200)
    expect(some.json).toEqual({ columns: ['phase', 'progress'] })
    expect(await shownOf()).toEqual({
      project: { code: project.code, name: `Project ${project.code}` },
      columns: ['phase', 'progress'],
      counts: null,
      features: [{ name: 'Lowongan Kerja', phase: 'Fase 1', progress: 80 }],
    })

    const all = await lead.put(url, { columns: DEV_PUBLIC_COLUMNS })
    expect(all.json).toEqual({ columns: DEV_PUBLIC_COLUMNS })
    const everything = await shownOf()
    expect(everything?.features[0]).toMatchObject({ priority: 'CRITICAL', updated: todayWib() })
    expect(JSON.stringify(everything)).not.toContain('Perbaikan sebelum rilis')

    // Saving the same choice again is not a change, so the history stays short.
    expect((await lead.put(url, { columns: DEV_PUBLIC_COLUMNS })).status).toBe(200)
    expect((await lead.put(url, { columns: [] })).json).toEqual({ columns: [] })
    expect((await shownOf())?.features).toEqual([{ name: 'Lowongan Kerja' }])
    const log = await lead.get(`${P()}/audit-logs?entity_type=project&page_size=100`)
    const changes = (log.json.data as { changes: { field: string; new: unknown }[] }[]).flatMap(
      (entry) => entry.changes.filter((change) => change.field === 'dev_public_columns'),
    )
    expect(changes.map((change) => change.new)).toEqual([
      [],
      [...DEV_PUBLIC_COLUMNS],
      ['phase', 'progress'],
    ])

    await lead.patch(`${P()}/development/public`, { module_ids: [loker], dev_public: false })
  })

  it('leaves a Fase without losing its rows, and is deleted only when nothing holds it', async () => {
    // Taken out of every Fase, the Fitur stays in Pengembangan with its row.
    const out = await lead.delete(`${P()}/modules/${gig}?scope=all`)
    expect(out.status).toBe(200)
    const kept = await one(gig)
    expect(kept.rows.map((r) => r.code)).toEqual(['KH-DEV-002'])
    expect(kept.phases).toEqual([{ id: null, title: null }])

    // Still in a Fase, or with scenarios: it cannot be deleted.
    const inUse = await lead.delete(`${P()}/development/features/${loker}`)
    expect(inUse.status).toBe(409)
    expect(inUse.json.error.details).toEqual([{ field: 'module_id', message: 'FEATURE_IN_USE' }])

    const spare = await record('SISA', 'Fitur Sisa')
    expect(
      (await lead.post(`${P()}/development/rows`, { module_id: spare, code: 'KH-DEV-050' })).status,
    ).toBe(201)
    const bug = await lead.post(`${P()}/defects`, {
      title: 'Masalah di fitur sisa',
      module_id: spare,
      evidence: [await lead.proof(project.code)],
    })
    expect(bug.status).toBe(201)
    expect((await tester.delete(`${P()}/development/features/${spare}`)).status).toBe(403)
    expect(
      (await lead.delete(`${P()}/development/features/${spare}?problems_to=${spare}`)).status,
    ).toBe(422)

    const gone = await lead.delete(`${P()}/development/features/${spare}?problems_to=${gig}`)
    expect(gone.status).toBe(204)
    expect((await lead.get(`${P()}/development/features/${spare}`)).status).toBe(404)
    expect(
      await select(h.pool, 'SELECT id FROM dev_items WHERE project_id = ? AND item_code = ?', [
        project.id,
        'KH-DEV-050',
      ]),
    ).toEqual([])
    // Its problem moved to the chosen Fitur.
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).json.module.id).toBe(gig)
  })

  it('deletes a row only: its Fitur, scenarios and results stay', async () => {
    const deleted = await lead.delete(`${P()}/development/rows/${firstRow}`)
    expect(deleted.status).toBe(204)
    expect((await tester.delete(`${P()}/development/rows/${secondRow}`)).status).toBe(403)
    const after = await one(loker)
    expect(after.rows).toEqual([])
    expect(after.tests.scenarios).toBe(4)
    expect((await lead.delete(`${P()}/development/rows/${firstRow}`)).status).toBe(404)
  })
})

const WORKBOOK_HEADER = [
  'ID',
  'Phase',
  'Modul/Fitur',
  'Sprint/Rilis',
  'Product Owner',
  'Prioritas',
  'Tahap Saat Ini',
  'Status',
  '% Progress',
  'Target Selesai',
  'Dev %',
  'QA %',
  'UAT %',
  'Tindak Lanjut',
  'Update Terakhir',
]

const workbook = (rows: Cell[][], header: string[] = WORKBOOK_HEADER) => ({
  name: 'Update Progress Pengembangan.xlsx',
  data: buildXlsx([{ name: 'Sheet1', rows: [header, ...rows] }]),
})

const preview = (file: { name: string; data: Buffer }) =>
  lead.upload(`${P()}/transfer/import/devitems/preview`, [file])
const apply = (token: string) =>
  lead.post(`${P()}/transfer/import/devitems/apply`, { token, options: {} })

describe('the progress workbook', () => {
  // A project of its own, so the rows above do not count here.
  beforeAll(() => useProject('ADMIN'))

  it('matches rows to Fitur by name, records the rest in Belum Masuk Fase, and downloads the same columns', async () => {
    await record('CDC', 'Pusat Karier')
    const file = workbook([
      [
        'KH-DEV-901',
        'Fase 1',
        'pusat  KARIER',
        'Rilis Q3-2026',
        'Pasker',
        'Critical',
        'Production',
        'Production',
        { n: 80 },
        '20 Juli 2026',
        { n: 0 },
        { n: 0 },
        { n: 0 },
        'Bug Fixing',
        { n: serial(2026, 9, 24), date: true },
      ],
      [
        'KH-DEV-902',
        'Fase 2',
        'Layanan Contoh Kalender',
        'Rilis Q4-2026',
        'Pasker',
        'High',
        'Development',
        'Done Dev',
        { n: 0 },
        'Desember 2026',
        { n: 0 },
        { n: 0 },
        { n: 0 },
        'Handover ke Fase 2',
        { n: serial(2026, 7, 6), date: true },
      ],
      ['KH-DEV-903', 'Fase 3', 'Beranda Contoh', '', 'Pasker', 'High', 'Backlog', 'Menunggu Kabar'],
      // The same new name again: one Fitur with two rows.
      [
        'KH-DEV-904',
        'Fase 3',
        'layanan contoh kalender',
        '',
        'Pasker',
        'Medium',
        'Backlog',
        'To Do',
      ],
      ['KH-DEV-901', 'Fase 1', 'Dua kali di berkas'],
      ['', 'Fase 3', 'Tanpa ID'],
    ])
    const shown = await preview(file)
    expect(shown.status).toBe(200)
    expect(shown.json.counts).toMatchObject({ CREATE: 4, UPDATE: 0, ERROR: 2 })
    const message = (label: string) =>
      shown.json.rows.find((r: { label: string }) => r.label.startsWith(label)).messages
    expect(message('KH-DEV-901')).toContainEqual({
      level: 'info',
      code: 'NAME_DIFFERS',
      value: 'Pusat Karier',
    })
    expect(message('KH-DEV-902')).toContainEqual({
      level: 'info',
      code: 'NEW_FEATURE',
      value: 'Layanan Contoh Kalender',
    })
    expect(message('KH-DEV-903')).toContainEqual({
      level: 'warning',
      code: 'UNKNOWN_STATUS',
      value: 'Menunggu Kabar',
    })
    expect(message('KH-DEV-904')).toContainEqual({
      level: 'info',
      code: 'NEW_FEATURE',
      value: 'Layanan Contoh Kalender',
    })
    // Nothing is saved before the import is applied.
    expect((await features()).flatMap((f) => f.rows)).toEqual([])

    const applied = await apply(shown.json.token)
    expect(applied.status).toBe(200)
    expect(applied.json.counts).toMatchObject({ CREATE: 4, ERROR: 2 })
    const list = await features()
    expect(list.map((f) => f.module.module_code).sort()).toEqual([
      'AUTH',
      'CDC',
      'KH-DEV-902',
      'KH-DEV-903',
    ])
    const cdc = byCode(list, 'CDC')
    // A matched row keeps the Fitur's own name.
    expect(cdc.module.name).toBe('Pusat Karier')
    expect(cdc.rows).toHaveLength(1)
    expect(cdc.rows[0]).toMatchObject({
      code: 'KH-DEV-901',
      phase_label: 'Fase 1',
      release_label: 'Rilis Q3-2026',
      product_owner: 'Pasker',
      priority: 'CRITICAL',
      stage: 'PRODUCTION',
      status: 'PRODUCTION',
      progress_pct: 80,
      target_text: '20 Juli 2026',
      follow_up: 'Bug Fixing',
      last_update_on: '2026-09-24',
    })
    const calendar = byCode(list, 'KH-DEV-902')
    expect(calendar).toMatchObject({
      module: { name: 'Layanan Contoh Kalender' },
      phases: [{ id: null, title: null }],
    })
    expect(calendar.rows.map((r) => r.code).sort()).toEqual(['KH-DEV-902', 'KH-DEV-904'])
    // Fase 3 rows leave the date and the release empty; the unknown status keeps the default.
    expect(byCode(list, 'KH-DEV-903').rows[0]).toMatchObject({
      release_label: null,
      last_update_on: null,
      status: 'TODO',
    })

    // The download has the workbook's columns in its own words, plus the code of each Fitur.
    const res = await lead.raw(`${P()}/transfer/export/devitems?locale=id`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/pengembangan/)
    const sheet = readWorkbook(res.bytes).sheets.find((s) => s.name === 'Pengembangan')!
    expect(sheet.rows[0]).toEqual([...WORKBOOK_HEADER, 'Kode Fitur'])
    expect(sheet.rows).toHaveLength(5)
    expect(sheet.rows[1]).toEqual([
      'KH-DEV-901',
      'Fase 1',
      'Pusat Karier',
      'Rilis Q3-2026',
      'Pasker',
      'Critical',
      'Production',
      'Production',
      '80',
      '20 Juli 2026',
      '0',
      '0',
      '0',
      'Bug Fixing',
      '2026-09-24',
      'CDC',
    ])
    expect((await tester.raw(`${P()}/transfer/export/devitems`)).status).toBe(403)

    // Importing the download again changes nothing, though the workbook spelled a name its own way.
    const back = await preview({ name: 'pengembangan.xlsx', data: res.bytes })
    expect(back.json.counts).toMatchObject({ CREATE: 0, UPDATE: 0, UNCHANGED: 4, ERROR: 0 })

    // The team's next version of the workbook updates the same rows by their ID.
    const next = workbook([
      [
        'KH-DEV-902',
        'Fase 2',
        'Layanan Contoh Kalender',
        'Rilis Q4-2026',
        'Pasker',
        'High',
        'Production',
        'Waiting for Release',
        { n: 95.5 },
        'Desember 2026',
        { n: 100 },
        { n: 40 },
        { n: 0 },
        '',
        { n: serial(2026, 12, 1), date: true },
      ],
    ])
    const updated = await preview(next)
    expect(updated.json.counts).toMatchObject({ UPDATE: 1, CREATE: 0 })
    await apply(updated.json.token)
    expect(
      byCode(await features(), 'KH-DEV-902').rows.find((r) => r.code === 'KH-DEV-902'),
    ).toMatchObject({
      stage: 'PRODUCTION',
      status: 'WAITING_RELEASE',
      progress_pct: 95.5,
      dev_pct: 100,
      qa_pct: 40,
      follow_up: null,
      last_update_on: '2026-12-01',
    })
    // A file without the other rows leaves them alone.
    expect((await features()).flatMap((f) => f.rows)).toHaveLength(4)
  })

  it('moves a row to the Fitur its code names, and never mixes up two new Fitur', async () => {
    const header = [...WORKBOOK_HEADER, 'Kode Fitur']
    const moving = workbook(
      [
        [
          'KH-DEV-903',
          'Fase 3',
          'Beranda Contoh',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          'CDC',
        ],
      ],
      header,
    )
    const shown = await preview(moving)
    expect(shown.json.counts).toMatchObject({ UPDATE: 1 })
    expect(shown.json.rows[0].messages).toContainEqual({
      level: 'info',
      code: 'NAME_DIFFERS',
      value: 'Pusat Karier',
    })
    await apply(shown.json.token)
    const list = await features()
    expect(
      byCode(list, 'CDC')
        .rows.map((r) => r.code)
        .sort(),
    ).toEqual(['KH-DEV-901', 'KH-DEV-903'])
    // The Fitur it left stays recorded, without rows.
    expect(byCode(list, 'KH-DEV-903').rows).toEqual([])

    // One new name with two different codes in the same file is refused.
    const clash = await preview(
      workbook(
        [
          [
            'KH-DEV-950',
            'Fase 4',
            'Fitur Baru Uji',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            'FBU',
          ],
          [
            'KH-DEV-951',
            'Fase 4',
            'fitur baru uji',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            'FBX',
          ],
        ],
        header,
      ),
    )
    expect(clash.json.counts).toMatchObject({ CREATE: 1, ERROR: 1 })
    expect(
      clash.json.rows.find((r: { label: string }) => r.label.startsWith('KH-DEV-951')).messages,
    ).toEqual([{ level: 'error', code: 'FEATURE_CODE_CLASH', value: 'FBU' }])
  })

  it('refuses a file that is not the workbook', async () => {
    const shown = await lead.upload(`${P()}/transfer/import/devitems/preview`, [
      {
        name: 'lain.xlsx',
        data: buildXlsx([
          {
            name: 'Sheet1',
            rows: [
              ['Nama', 'Email'],
              ['A', 'a@contoh.invalid'],
            ],
          },
        ]),
      },
    ])
    expect(shown.status).toBe(422)
  })
})

/**
 * Migration 0023 on rows saved by v1.10.0, which had no Fitur of their own: each gets the one
 * Fitur it was linked to, else the project's Fitur with the same name (the oldest), else one new
 * Fitur per name coded with its first ID. Nothing is deleted, and a second run changes nothing.
 */
describe('migration 0023 on v1.10.0 rows', () => {
  async function runMigration() {
    const cnf = readCnf()
    const conn = await mysql.createConnection({
      host: cnf.host,
      port: Number(cnf.port),
      user: cnf.user,
      password: cnf.password,
      database: TEST_DATABASE,
      multipleStatements: true,
    })
    try {
      await conn.query(
        readFileSync(
          new URL('../../../database/migrations/0023_development_features.sql', import.meta.url),
          'utf8',
        ),
      )
    } finally {
      await conn.end()
    }
  }

  it('gives every old row a Fitur by the same rules as an import', async () => {
    const main = await createProject(h.pool)
    const other = await createProject(h.pool)
    const moduleOf = async (projectId: string, code: string, name: string) =>
      insertedId(
        await execute(
          h.pool,
          'INSERT INTO modules (project_id, module_code, name) VALUES (?, ?, ?)',
          [projectId, code, name],
        ),
      )
    const loker = await moduleOf(main.id, 'LOKER', 'Lowongan Kerja')
    await moduleOf(main.id, 'LOKER-LAMA', 'lowongan kerja')
    const gig = await moduleOf(main.id, 'GIG', 'Gig Workers')
    const notif = await moduleOf(main.id, 'NOTIF', 'Notifikasi')
    const oldRow = async (projectId: string, code: string, title: string) =>
      insertedId(
        await execute(
          h.pool,
          'INSERT INTO dev_items (project_id, module_id, item_code, title) VALUES (?, NULL, ?, ?)',
          [projectId, code, title],
        ),
      )
    const rows = {
      byName: await oldRow(main.id, 'KH-DEV-001', ' Lowongan  Kerja '),
      linked: await oldRow(main.id, 'KH-DEV-002', 'Pekerja Lepas'),
      twoLinks: await oldRow(main.id, 'KH-DEV-003', 'Notifikasi'),
      fresh: await oldRow(main.id, 'KH-DEV-004', 'Dasbor Publik'),
      freshAgain: await oldRow(main.id, 'KH-DEV-005', 'dasbor  publik'),
      elsewhere: await oldRow(other.id, 'KH-DEV-001', 'Lowongan Kerja'),
    }
    const link = (rowId: string, moduleId: string) =>
      execute(h.pool, 'INSERT INTO dev_item_features (dev_item_id, module_id) VALUES (?, ?)', [
        rowId,
        moduleId,
      ])
    await link(rows.linked, gig)
    await link(rows.twoLinks, gig)
    await link(rows.twoLinks, loker)

    const ownerOf = async () =>
      Object.fromEntries(
        (
          await select<{ id: string; module_id: string | null }>(
            h.pool,
            `SELECT id, module_id FROM dev_items WHERE id IN (${Object.values(rows).join(', ')})`,
          )
        ).map((r) => [String(r.id), r.module_id === null ? null : String(r.module_id)]),
      )
    const modulesOf = (projectId: string) =>
      select<{ id: string; module_code: string; name: string }>(
        h.pool,
        'SELECT id, module_code, name FROM modules WHERE project_id = ? ORDER BY id',
        [projectId],
      )

    await runMigration()
    const fresh = (await modulesOf(main.id)).find((m) => m.module_code === 'KH-DEV-004')!
    expect(fresh.name).toBe('Dasbor Publik')
    const elsewhere = (await modulesOf(other.id)).find((m) => m.module_code === 'KH-DEV-001')!
    expect(elsewhere.name).toBe('Lowongan Kerja')
    const owners = await ownerOf()
    expect(owners).toEqual({
      [rows.byName]: String(loker),
      [rows.linked]: String(gig),
      [rows.twoLinks]: String(notif),
      [rows.fresh]: String(fresh.id),
      [rows.freshAgain]: String(fresh.id),
      [rows.elsewhere]: String(elsewhere.id),
    })
    expect((await modulesOf(main.id)).map((m) => m.module_code)).toEqual([
      'AUTH',
      'LOKER',
      'LOKER-LAMA',
      'GIG',
      'NOTIF',
      'KH-DEV-004',
    ])
    // The old links are kept as they were.
    expect(
      await select(
        h.pool,
        'SELECT module_id FROM dev_item_features WHERE dev_item_id = ? ORDER BY module_id',
        [rows.twoLinks],
      ),
    ).toHaveLength(2)

    // A second run changes nothing.
    await runMigration()
    expect(await ownerOf()).toEqual(owners)
    expect(await modulesOf(main.id)).toHaveLength(6)
    expect(await modulesOf(other.id)).toHaveLength(2)
  })
})
