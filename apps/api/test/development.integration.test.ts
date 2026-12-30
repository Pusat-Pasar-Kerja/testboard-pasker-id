import { devPercent, type DevItemDto } from '@testboard/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readWorkbook } from '../src/imports/xlsx.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'
import { buildXlsx, type Cell } from './support/xlsx-fixture.js'

/**
 * Pengembangan (ADR 0029, owner's answers of 30 Dec 2026): the rows of the team's progress
 * workbook head features in any Fase. Every member reads them; the leads add, change, link and
 * delete them; QA % and UAT % come from the linked features' latest results; the workbook is
 * imported as it is and downloaded with the same columns.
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

async function phase(code: string, title: string) {
  const res = await lead.post(`${P()}/cycles`, { cycle_code: code, title, status_code: 'ACTIVE' })
  expect(res.status).toBe(201)
  return res.json.id as string
}

async function feature(code: string, name: string) {
  const res = await lead.post(`${P()}/modules`, { module_code: code, name })
  expect(res.status).toBe(201)
  return res.json.id as string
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

const item = async (id: string) => (await lead.get(`${P()}/development/${id}`)).json as DevItemDto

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

const workbook = (rows: Cell[][]) => ({
  name: 'Update Progress Pengembangan.xlsx',
  data: buildXlsx([{ name: 'Sheet1', rows: [WORKBOOK_HEADER, ...rows] }]),
})

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  const person = await createUser(h.pool, { name: 'Budi Penguji' })
  await addMember(h.pool, project.id, person.id, 'TESTER')
  tester = new Client(h)
  await tester.login(person.email)
})

describe('a development row', () => {
  let rowId: string
  let fase: string
  let modules: { LOKER: string; GIG: string }
  let cases: string[]

  it('is added by the leads and read by every member', async () => {
    const denied = await tester.post(`${P()}/development`, { code: 'X-1', title: 'Tidak boleh' })
    expect(denied.status).toBe(403)

    const created = await lead.post(`${P()}/development`, {
      code: 'kh-dev-001',
      phase_label: 'Fase 1',
      title: 'Modul Verifikasi Lowongan',
      priority: 'CRITICAL',
      progress_pct: 80,
      qa_pct: 10,
      uat_pct: 5,
    })
    expect(created.status).toBe(201)
    expect(created.json).toMatchObject({
      code: 'KH-DEV-001',
      phase_label: 'Fase 1',
      stage: 'BACKLOG',
      status: 'TODO',
      progress_pct: 80,
      last_update_on: todayWib(),
      features: [],
      tests: { scenarios: 0 },
    })
    rowId = created.json.id

    // Without scenarios the typed numbers are shown.
    expect(devPercent(created.json, 'qa')).toMatchObject({ value: 10, auto: false })
    expect(devPercent(created.json, 'uat')).toMatchObject({ value: 5, auto: false })

    const again = await lead.post(`${P()}/development`, { code: 'KH-DEV-001', title: 'Dua kali' })
    expect(again.status).toBe(409)
    expect(again.json.error.details[0].field).toBe('code')

    const seen = await tester.get(`${P()}/development`)
    expect(seen.status).toBe(200)
    expect(seen.json.map((i: DevItemDto) => i.code)).toEqual(['KH-DEV-001'])
    expect((await tester.patch(`${P()}/development/${rowId}`, { status: 'QA' })).status).toBe(403)
  })

  it('heads features in any Fase and counts their latest results', async () => {
    fase = await phase('F-1', 'Fase 1')
    modules = { LOKER: await feature('LOKER', 'Lowongan'), GIG: await feature('GIG', 'Gig') }
    cases = [
      await scenario('LOKER', 'Cari lowongan', fase),
      await scenario('LOKER', 'Simpan lowongan', fase),
      await scenario('GIG', 'Daftar gig', fase),
      await scenario('GIG', 'Batal gig', fase),
    ]
    const linked = await lead.put(`${P()}/development/${rowId}/features`, {
      module_ids: [modules.LOKER, modules.GIG],
    })
    expect(linked.status).toBe(200)
    expect(
      linked.json.features.map((f: { module: { module_code: string } }) => f.module.module_code),
    ).toEqual(['GIG', 'LOKER'])
    expect(linked.json.tests.scenarios).toBe(4)
    expect(linked.json.features[0].phases).toEqual([{ id: fase, title: 'Fase 1' }])
    // Scenarios without any result yet: the team's numbers stay.
    expect(devPercent(linked.json, 'qa')).toMatchObject({ value: 10, auto: false })
    expect(devPercent(linked.json, 'uat')).toMatchObject({ value: 5, auto: false })

    // QA % from the results without a UAT: the latest attempt counts.
    await routine(cases[0]!, 'PASSED')
    await routine(cases[1]!, 'FAILED')
    await routine(cases[1]!, 'PASSED')
    await routine(cases[2]!, 'PASSED')
    await routine(cases[2]!, 'FAILED')
    let now = await item(rowId)
    expect(now.tests.qa).toMatchObject({ total: 4, passed: 2, failed: 1 })
    expect(devPercent(now, 'qa')).toEqual({ value: 50, auto: true, passed: 2, total: 4 })
    // No result in a UAT yet: UAT % is still the team's number.
    expect(devPercent(now, 'uat')).toEqual({ value: 5, auto: false, passed: 0, total: 0 })

    // UAT % from the results in a UAT.
    const uat = await lead.post(`${P()}/uats`, {
      cycle_id: fase,
      name: 'UAT Lowongan',
      module_ids: [modules.LOKER],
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
    now = await item(rowId)
    expect(now.tests.uat).toMatchObject({ total: 4, passed: 1 })
    expect(devPercent(now, 'uat')).toMatchObject({ value: 25, auto: true })
    // Results without a UAT are not counted again in UAT %, and the other way round.
    expect(now.tests.qa.passed).toBe(2)

    // A feature of another project cannot be linked.
    const other = await createProject(h.pool)
    const admin2 = await createUser(h.pool, { name: 'Sari Lain' })
    await addMember(h.pool, other.id, admin2.id, 'QA_LEAD')
    const lead2 = new Client(h)
    await lead2.login(admin2.email)
    const foreign = (
      await lead2.post(`/projects/${other.code}/modules`, { module_code: 'LAIN', name: 'Lain' })
    ).json.id as string
    const refused = await lead.put(`${P()}/development/${rowId}/features`, {
      module_ids: [modules.LOKER, foreign],
    })
    expect(refused.status).toBe(422)
    expect((await item(rowId)).features).toHaveLength(2)
  })

  it('is changed on its own page; an edit is today’s update', async () => {
    const changed = await lead.patch(`${P()}/development/${rowId}`, {
      status: 'BUG_FIXING',
      stage: 'PRODUCTION',
      follow_up: 'Perbaikan sebelum rilis',
      last_update_on: '2026-09-24',
    })
    expect(changed.status).toBe(200)
    expect(changed.json).toMatchObject({
      status: 'BUG_FIXING',
      stage: 'PRODUCTION',
      follow_up: 'Perbaikan sebelum rilis',
      last_update_on: '2026-09-24',
    })
    const later = await lead.patch(`${P()}/development/${rowId}`, { dev_pct: 100 })
    expect(later.json).toMatchObject({ dev_pct: 100, last_update_on: todayWib() })
    expect((await lead.patch(`${P()}/development/${rowId}`, { dev_pct: 101 })).status).toBe(422)
    expect((await lead.patch(`${P()}/development/${rowId}`, {})).status).toBe(422)
  })

  it('loses only the link when a feature is deleted, and never touches features itself', async () => {
    const gone = await feature('HAPUS', 'Fitur Dihapus')
    await scenario('HAPUS', 'Belum pernah diuji', fase)
    await lead.put(`${P()}/development/${rowId}/features`, {
      module_ids: [modules.LOKER, modules.GIG, gone],
    })
    expect((await item(rowId)).features).toHaveLength(3)
    const removed = await lead.delete(`${P()}/modules/${gone}?scope=all`)
    expect(removed.status).toBe(200)
    expect(removed.json.feature_removed).toBe(true)
    const now = await item(rowId)
    expect(now.features.map((f) => f.module.module_code)).toEqual(['GIG', 'LOKER'])

    const deleted = await lead.delete(`${P()}/development/${rowId}`)
    expect(deleted.status).toBe(204)
    expect((await lead.get(`${P()}/development/${rowId}`)).status).toBe(404)
    const scenarios = await lead.get(`${P()}/test-cases?page_size=100`)
    expect(scenarios.json.data.some((c: { title: string }) => c.title === 'Cari lowongan')).toBe(
      true,
    )
  })
})

describe('the progress workbook', () => {
  // A project of its own, so the rows above do not count here.
  beforeAll(async () => {
    project = await createProject(h.pool)
    const admin = await createUser(h.pool, { name: 'Dewi Pengelola' })
    await addMember(h.pool, project.id, admin.id, 'ADMIN')
    lead = new Client(h)
    await lead.login(admin.email)
    const person = await createUser(h.pool, { name: 'Tono Penguji' })
    await addMember(h.pool, project.id, person.id, 'TESTER')
    tester = new Client(h)
    await tester.login(person.email)
  })

  it('is imported as it is, updated by its ID, and downloaded with the same columns', async () => {
    await feature('CDC', 'Pusat Karier')
    const file = workbook([
      [
        'KH-DEV-901',
        'Fase 1',
        'Modul Contoh Verifikasi',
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
      ['KH-DEV-901', 'Fase 1', 'Dua kali di berkas'],
      ['', 'Fase 3', 'Tanpa ID'],
    ])
    const shown = await lead.upload(`${P()}/transfer/import/devitems/preview`, [file])
    expect(shown.status).toBe(200)
    expect(shown.json.counts).toMatchObject({ CREATE: 3, UPDATE: 0, ERROR: 2 })
    const odd = shown.json.rows.find((r: { label: string }) => r.label.startsWith('KH-DEV-903'))
    expect(odd.messages).toContainEqual({
      level: 'warning',
      code: 'UNKNOWN_STATUS',
      value: 'Menunggu Kabar',
    })
    expect((await lead.get(`${P()}/development`)).json).toHaveLength(0)

    const applied = await lead.post(`${P()}/transfer/import/devitems/apply`, {
      token: shown.json.token,
      options: {},
    })
    expect(applied.status).toBe(200)
    expect(applied.json.counts).toMatchObject({ CREATE: 3, ERROR: 2 })
    const list = (await lead.get(`${P()}/development`)).json as DevItemDto[]
    expect(list.map((i) => i.code)).toEqual(['KH-DEV-901', 'KH-DEV-902', 'KH-DEV-903'])
    expect(list[0]).toMatchObject({
      phase_label: 'Fase 1',
      title: 'Modul Contoh Verifikasi',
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
    expect(list[1]).toMatchObject({ status: 'DONE_DEV', last_update_on: '2026-07-06' })
    // Fase 3 rows leave the date and the release empty; the unknown status keeps the default.
    expect(list[2]).toMatchObject({ release_label: null, last_update_on: null, status: 'TODO' })

    // The download has the workbook's columns in its own words, plus the linked features.
    await lead.put(`${P()}/development/${list[0]!.id}/features`, {
      module_ids: [
        ((await lead.get(`${P()}/modules`)).json as { id: string; module_code: string }[]).find(
          (m) => m.module_code === 'CDC',
        )!.id,
      ],
    })
    const res = await lead.raw(`${P()}/transfer/export/devitems?locale=id`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(/pengembangan/)
    const sheet = readWorkbook(res.bytes).sheets.find((s) => s.name === 'Pengembangan')!
    expect(sheet.rows[0]).toEqual([...WORKBOOK_HEADER, 'Fitur Terkait'])
    expect(sheet.rows[1]).toEqual([
      'KH-DEV-901',
      'Fase 1',
      'Modul Contoh Verifikasi',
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
      'CDC · Pusat Karier',
    ])
    expect((await tester.raw(`${P()}/transfer/export/devitems`)).status).toBe(403)

    // Importing the download again changes nothing.
    const back = await lead.upload(`${P()}/transfer/import/devitems/preview`, [
      { name: 'pengembangan.xlsx', data: res.bytes },
    ])
    expect(back.json.counts).toMatchObject({ CREATE: 0, UPDATE: 0, UNCHANGED: 3, ERROR: 0 })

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
    const updated = await lead.upload(`${P()}/transfer/import/devitems/preview`, [next])
    expect(updated.json.counts).toMatchObject({ UPDATE: 1, CREATE: 0 })
    await lead.post(`${P()}/transfer/import/devitems/apply`, {
      token: updated.json.token,
      options: {},
    })
    const after = (await lead.get(`${P()}/development`)).json as DevItemDto[]
    expect(after.find((i) => i.code === 'KH-DEV-902')).toMatchObject({
      stage: 'PRODUCTION',
      status: 'WAITING_RELEASE',
      progress_pct: 95.5,
      dev_pct: 100,
      qa_pct: 40,
      follow_up: null,
      last_update_on: '2026-12-01',
    })
    // A file without the row leaves the other rows alone.
    expect(after).toHaveLength(3)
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
