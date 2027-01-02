import type {
  DefectListRow,
  EvidenceItem,
  Paginated,
  PhaseTreeDto,
  TestCaseDetail,
  TestCaseListRow,
  TestRunDetail,
} from '@testboard/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execute } from '../src/db/tx.js'
import { uiPng } from './support/fixtures.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Photos where people look (ADR 0034): the photos of the results come along in the lists of a
 * Fase, a UAT and Bug Reporting, on the scenario itself and as a total per Fase and Fitur, and
 * the Evidence Center can be narrowed to one Fase, Fitur, UAT or kind of item.
 */
const h = createHarness()
afterAll(async () => {
  await h.files.idle()
  await h.pool.end()
})

let project: { id: string; code: string }
let lead: Client
let fase: string
let loker: string
let run: string
/** Scenarios: in the UAT, outside a UAT, without a Fitur, and never tested. */
let inUat: string
let without: string
let loose: string
let untested: string
let bug: string
const file: Record<
  'early' | 'late' | 'routine' | 'loose' | 'problem' | 'reference' | 'spare' | 'text',
  string
> = { early: '', late: '', routine: '', loose: '', problem: '', reference: '', spare: '', text: '' }
const P = () => `/projects/${project.code}`

async function upload(name: string, data: Buffer | string = '') {
  const res = await lead.upload(`${P()}/files`, [{ name, data: data || (await uiPng()) }])
  expect(res.status).toBe(202)
  return String(res.json.files[0].id)
}

async function scenario(title: string, more: Record<string, unknown> = {}) {
  const res = await lead.post(`${P()}/test-cases`, {
    cycle_id: fase,
    title,
    expected_result: 'Berhasil',
    case_status: 'READY',
    ...more,
  })
  expect(res.status).toBe(201)
  return String(res.json.id)
}

/** A passed result with its files, tested on the given day. */
async function result(runCaseId: string, day: string, evidence: Record<string, unknown>[]) {
  const res = await lead.post(`${P()}/run-cases/${runCaseId}/executions`, {
    result_status: 'PASSED',
    evidence,
  })
  expect(res.status).toBe(201)
  await execute(h.pool, 'UPDATE test_executions SET tested_at = ? WHERE id = ?', [
    `${day} 03:00:00`,
    res.json.id,
  ])
}

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)

  for (const name of Object.keys(file) as (keyof typeof file)[]) {
    file[name] = await upload(
      name === 'text' ? 'catatan.txt' : `${name}.png`,
      name === 'text' ? 'Catatan penguji' : '',
    )
  }
  await h.files.idle()

  fase = String(
    (
      await lead.post(`${P()}/cycles`, {
        cycle_code: 'FASE-1',
        title: 'Fase 1',
        status_code: 'ACTIVE',
      })
    ).json.id,
  )
  loker = String(
    (await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lowongan' })).json.id,
  )
  inUat = await scenario('Cari lowongan', { module_code: 'LOKER' })
  without = await scenario('Simpan lowongan', { module_code: 'LOKER' })
  untested = await scenario('Batal melamar', { module_code: 'LOKER' })
  loose = await scenario('Belum berfitur')
  const linked = await lead.post(`${P()}/test-cases/${untested}/files`, {
    files: [{ file_id: file.reference }],
  })
  expect(linked.status).toBe(201)

  // One UAT with the first scenario only, tried twice: a photo each time, and a note.
  run = String((await lead.post(`${P()}/runs`, { name: 'UAT 1', cycle_id: fase })).json.id)
  await lead.post(`${P()}/runs/${run}/cases`, { test_case_ids: [inUat] })
  await lead.post(`${P()}/runs/${run}/status`, { status_code: 'ACTIVE' })
  const detail = (await lead.get(`${P()}/runs/${run}`)).json as TestRunDetail
  const runCase = detail.run_cases.find((rc) => rc.test_case_id === inUat)!.run_case_id
  await result(runCase, '2026-07-20', [{ file_id: file.early, caption: 'Percobaan pertama' }])
  await result(runCase, '2026-07-21', [{ file_id: file.late }, { file_id: file.text }])

  // Two results without a UAT, one of a scenario that has no Fitur yet.
  for (const [id, fileId, day] of [
    [without, file.routine, '2026-07-22'],
    [loose, file.loose, '2026-07-19'],
  ] as const) {
    const target = (await lead.post(`${P()}/test-cases/${id}/routine`, {})).json
    await result(target.run_case_id, day, [{ file_id: fileId }])
  }
  const problem = await lead.post(`${P()}/defects`, {
    title: 'Tombol cari diam',
    module_id: loker,
    cycle_id: fase,
    evidence: [{ file_id: file.problem }],
  })
  expect(problem.status).toBe(201)
  bug = String(problem.json.id)
})

const scenarios = async (query = '') =>
  (await lead.get(`${P()}/test-cases?cycle=${fase}${query}`)).json as Paginated<TestCaseListRow>
const ids = (list: { id: string }[]) => list.map((item) => item.id)

describe('photos in the lists', () => {
  it('come along with every scenario, newest result first', async () => {
    const list = (await scenarios()).data
    const evidence = (id: string) => list.find((item) => item.id === id)!.evidence
    expect(ids(evidence(inUat))).toEqual([file.late, file.text, file.early])
    expect(evidence(inUat)[0]).toEqual({
      id: file.late,
      evidence_type: 'SCREENSHOT',
      original_filename: 'late.png',
      caption: null,
      has_thumbnail: false,
    })
    expect(evidence(inUat)[2]!.caption).toBe('Percobaan pertama')
    expect(ids(evidence(without))).toEqual([file.routine])
    expect(ids(evidence(loose))).toEqual([file.loose])
    // A reference file belongs to the scenario, not to a result.
    expect(evidence(untested)).toEqual([])
  })

  it('can list only the scenarios with photos, tested last first', async () => {
    const list = await scenarios('&photos=1&sort=-tested_at')
    expect(ids(list.data)).toEqual([without, inUat, loose])
    expect(list.total).toBe(3)
  })

  it('show on the scenario under each of its results, with their captions', async () => {
    const detail = (await lead.get(`${P()}/test-cases/${inUat}`)).json as TestCaseDetail
    expect(detail.results.map((r) => ids(r.files))).toEqual([[file.late, file.text], [file.early]])
    expect(detail.results[1]!.files[0]!.caption).toBe('Percobaan pertama')
    expect(detail.files).toEqual([])
  })

  it('show in the UAT only when they were taken in that UAT', async () => {
    const detail = (await lead.get(`${P()}/runs/${run}`)).json as TestRunDetail
    expect(detail.run_cases.map((rc) => [rc.test_case_id, ids(rc.evidence)])).toEqual([
      [inUat, [file.late, file.text, file.early]],
    ])
  })

  it('show in Bug Reporting', async () => {
    const list = (await lead.get(`${P()}/defects`)).json as Paginated<DefectListRow>
    expect(ids(list.data.find((d) => d.id === bug)!.evidence)).toEqual([file.problem])
  })

  it('are counted per Fase and per Fitur: photos of results only', async () => {
    const tree = (await lead.get(`${P()}/phases`)).json as PhaseTreeDto
    const phase = tree.phases.find((p) => p.id === fase)!
    expect(phase.features.find((f) => f.module.id === loker)!.photos).toBe(3)
    // With the one of the scenario that has no Fitur yet.
    expect(phase.photos).toBe(4)
  })
})

describe('the Evidence Center', () => {
  const files = async (query: string) =>
    ((await lead.get(`${P()}/files?page_size=100&${query}`)).json as Paginated<EvidenceItem>).data
  const found = async (query: string) => ids(await files(query)).sort()
  const set = (...names: (keyof typeof file)[]) => names.map((name) => file[name]).sort()

  it('can be narrowed to where a file is used', async () => {
    expect(await found('used=result')).toEqual(set('early', 'late', 'routine', 'loose', 'text'))
    expect(await found('used=problem')).toEqual(set('problem'))
    expect(await found('used=scenario')).toEqual(set('reference'))
    expect(await found('used=unlinked')).toEqual(set('spare'))
    // A tab opened before this version still asks it the old way.
    expect(await found('unlinked=1')).toEqual(set('spare'))
  })

  it('can be narrowed to a Fase, a Fitur and a UAT, one by one or together', async () => {
    expect(await found(`cycle=${fase}`)).toEqual(
      set('early', 'late', 'routine', 'loose', 'text', 'problem', 'reference'),
    )
    expect(await found('cycle=none')).toEqual([])
    expect(await found(`module=${loker}&used=result`)).toEqual(
      set('early', 'late', 'routine', 'text'),
    )
    expect(await found('module=none')).toEqual(set('loose'))
    expect(await found(`run=${run}&used=result&type=SCREENSHOT`)).toEqual(set('early', 'late'))
    expect(await found(`cycle=${fase}&module=${loker}&run=${run}&used=result`)).toEqual(
      set('early', 'late', 'text'),
    )
    // Anything that is not an id is left out of the question, never an error.
    expect(await found("cycle=1'&used=problem")).toEqual(set('problem'))
  })

  it('names the scenario or the problem of every file', async () => {
    const all = await files('')
    const code = (id: string) => all.find((row) => row.id === id)!.usages.map((u) => u.code)
    const list = (await scenarios()).data
    expect(code(file.early)).toEqual([list.find((item) => item.id === inUat)!.case_code])
    expect(code(file.problem)).toEqual([expect.stringMatching(/^BUG-/)])
    expect(code(file.spare)).toEqual([])
  })

  it('leaves a deleted photo out of every list and total', async () => {
    await execute(h.pool, 'UPDATE file_objects SET deleted_at = NOW() WHERE id = ?', [file.loose])
    expect((await scenarios()).data.find((item) => item.id === loose)!.evidence).toEqual([])
    expect(ids((await scenarios('&photos=1')).data).sort()).toEqual([inUat, without].sort())
    const tree = (await lead.get(`${P()}/phases`)).json as PhaseTreeDto
    expect(tree.phases.find((p) => p.id === fase)!.photos).toBe(3)
  })
})
