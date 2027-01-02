import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { select, selectOne } from '../src/db/tx.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * A result that is a problem goes straight into Bug Reporting (ADR 0033): "Tidak Sesuai"
 * always, "Tidak Bisa Dicoba" when the page shows an error or does not open. The same from a
 * signed-in tester as from a table card, and never the same problem twice without asking.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let sri: Client
let sriId: string
let outsider: Client
let faseId: string
let uatId: string
let runCases: { run_case_id: string; module_code: string; case_code: string }[] = []
const P = () => `/projects/${project.code}`
const runCase = (moduleCode: string, index = 0) =>
  runCases.filter((rc) => rc.module_code === moduleCode)[index]!.run_case_id
const record = async (
  client: Client,
  runCaseId: string,
  body: Record<string, unknown>,
  key?: string,
) =>
  client.request(
    'POST',
    `${P()}/run-cases/${runCaseId}/executions`,
    body,
    key ? { 'Idempotency-Key': key } : {},
  )
const problems = async () =>
  (await lead.get(`${P()}/defects?page_size=100`)).json.data as {
    id: string
    bug_code: string
    title: string
  }[]

async function signIn(name: string) {
  const user = await createUser(h.pool, { name })
  const client = new Client(h)
  await client.login(user.email)
  return { user, client }
}

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await signIn('Pengelola')
  await addMember(h.pool, project.id, admin.user.id, 'QA_LEAD')
  lead = admin.client
  faseId = (
    await lead.post(`${P()}/cycles`, { cycle_code: 'F1', title: 'Fase 1', status_code: 'ACTIVE' })
  ).json.id
  const modules: Record<string, string> = {}
  for (const [code, name, titles] of [
    ['GIG', 'Gig Workers', ['Daftar gig']],
    ['LOKER', 'Lapor Loker', ['Buka halaman', 'Isi formulir', 'Simpan data']],
  ] as const) {
    modules[code] = (await lead.post(`${P()}/modules`, { module_code: code, name })).json.id
    for (const title of titles) {
      const saved = await lead.post(`${P()}/test-cases`, {
        module_code: code,
        cycle_id: faseId,
        title,
        test_steps_text: '1. Buka menu\n2. Klik tombol',
        expected_result: 'Data tersimpan',
        case_status: 'READY',
      })
      expect(saved.status).toBe(201)
    }
  }
  uatId = (
    await lead.post(`${P()}/uats`, {
      cycle_id: faseId,
      name: 'UAT 1',
      module_ids: [modules.LOKER, modules.GIG],
    })
  ).json.id
  await lead.patch(`${P()}/runs/${uatId}`, {
    environment_name: 'STAGING',
    build_version: '1.4.0',
  })
  await lead.post(`${P()}/runs/${uatId}/status`, { status_code: 'ACTIVE' })
  runCases = (await lead.get(`${P()}/runs/${uatId}`)).json.run_cases

  // Bu Sri works on Lapor Loker, by name; nothing is assigned to her scenario by scenario.
  const tester = await signIn('Bu Sri')
  sri = tester.client
  sriId = tester.user.id
  const people = await lead.post(`${P()}/uats/${uatId}/participants`, {
    people: [{ name: 'Bu Sri', email: tester.user.email }],
  })
  await lead.put(`${P()}/uats/${uatId}/features/${modules.LOKER}/assignees`, {
    group_ids: [],
    member_ids: [people.json[0].id],
  })
  const other = await signIn('Orang Luar')
  await addMember(h.pool, project.id, other.user.id, 'TESTER')
  outsider = other.client
})

describe('results of signed-in testers', () => {
  it('says who may answer, and goes on to the next scenario of the same person', async () => {
    const own = runCases
      .filter((rc) => rc.module_code === 'LOKER')
      .map((rc) => String(rc.run_case_id))
    const first = (await sri.get(`${P()}/run-cases/${own[0]}`)).json
    expect(first).toMatchObject({
      can_answer: true,
      assigned_to: null,
      previous_run_case_id: null,
      next_run_case_id: own[1],
    })
    expect((await sri.get(`${P()}/run-cases/${own[2]}`)).json.next_run_case_id).toBeNull()
    // Someone else's scenario can be read, not answered.
    const other = (await sri.get(`${P()}/run-cases/${runCase('GIG')}`)).json
    expect(other.can_answer).toBe(false)
    // Managers answer everything, in the order of the UAT.
    const all = (await lead.get(`${P()}/run-cases/${own[0]}`)).json
    expect(all.can_answer).toBe(true)
    expect([all.previous_run_case_id, all.next_run_case_id]).toContain(own[1])
  })

  it('puts "Tidak Sesuai" into Bug Reporting, once', async () => {
    const photo = await sri.proof(project.code)
    const body = {
      result_status: 'FAILED',
      actual_result: 'Tombol simpan tidak merespons',
      browser_name: 'Chrome',
      evidence: [photo],
    }
    const saved = await record(sri, runCase('LOKER', 0), body, 'satu-kali')
    expect(saved.status).toBe(201)
    expect(saved.json).toMatchObject({ result_status: 'FAILED', defect: { created: true } })
    const again = await record(sri, runCase('LOKER', 0), body, 'satu-kali')
    expect(again.json.defect).toEqual(saved.json.defect)
    expect(await problems()).toHaveLength(1)

    const problem = (await lead.get(`${P()}/defects/${saved.json.defect.id}`)).json
    const scenario = runCases.find((rc) => rc.run_case_id === runCase('LOKER', 0))!
    expect(problem).toMatchObject({
      title: `${scenario.case_code} - Buka halaman`,
      actual_behavior: 'Tombol simpan tidak merespons',
      expected_behavior: 'Data tersimpan',
      steps_to_reproduce: '1. Buka menu\n2. Klik tombol',
      status_code: 'OPEN',
      source_kind: 'UAT',
      module: { module_code: 'LOKER' },
      cycle: { id: faseId },
      environment_name: 'STAGING',
      build_version: '1.4.0',
      browser_name: 'Chrome',
      reported_by: { id: sriId },
      // The account is the reporter: no second name beside it.
      legacy_reporter_name: null,
      linked_executions: [{ execution_id: saved.json.id, result_status: 'FAILED' }],
    })
    expect(problem.files.map((f: { id: string }) => f.id)).toEqual([photo.file_id])
  })

  it('offers the open problem of the same scenario, and adds the next result to it', async () => {
    const known = (await problems())[0]!
    const url = `${P()}/run-cases/${runCase('LOKER', 0)}/similar-problems`
    expect((await sri.get(url)).json).toEqual([
      expect.objectContaining({ id: known.id, same_scenario: true, status_code: 'OPEN' }),
    ])
    // Another scenario: only by nearly the same words.
    const elsewhere = `${P()}/run-cases/${runCase('LOKER', 1)}/similar-problems`
    expect((await sri.get(elsewhere)).json).toEqual([])
    expect(
      (await sri.get(`${elsewhere}?q=${encodeURIComponent('tombol simpan tidak merespons')}`)).json,
    ).toEqual([expect.objectContaining({ id: known.id, same_scenario: false })])
    // Only for people who take part in this UAT.
    expect((await outsider.get(url)).status).toBe(404)

    // The same person again: the result is linked, without a "+1" of their own.
    const same = await record(sri, runCase('LOKER', 0), {
      result_status: 'FAILED',
      actual_result: 'Masih tidak merespons',
      evidence: [await sri.proof(project.code)],
      same_as_defect_id: known.id,
    })
    expect(same.json.defect).toEqual({ id: known.id, bug_code: known.bug_code, created: false })
    const confirmations = () =>
      select<{ user_id: string; note: string | null }>(
        h.pool,
        'SELECT user_id, note FROM defect_confirmations WHERE defect_id = ?',
        [known.id],
      )
    expect(await confirmations()).toHaveLength(0)
    // Someone else: "juga mengalami", with what they saw.
    await record(lead, runCase('LOKER', 0), {
      result_status: 'FAILED',
      actual_result: 'Di HP saya juga begitu',
      evidence: [await lead.proof(project.code)],
      same_as_defect_id: known.id,
    })
    expect(await confirmations()).toMatchObject([{ note: 'Di HP saya juga begitu' }])
    const detail = (await lead.get(`${P()}/defects/${known.id}`)).json
    expect(detail.linked_executions).toHaveLength(3)
    expect(detail.files).toHaveLength(3)
    // A result never moves a problem by itself.
    expect(detail.status_code).toBe('OPEN')
    expect(await problems()).toHaveLength(1)
  })

  it('names a second problem of the same scenario after what happened', async () => {
    const saved = await record(sri, runCase('LOKER', 0), {
      result_status: 'FAILED',
      actual_result: 'Ejaan judulnya salah\nSeharusnya "Lowongan"',
      evidence: [await sri.proof(project.code)],
    })
    expect(saved.json.defect.created).toBe(true)
    const titles = (await problems()).map((p) => p.title)
    expect(new Set(titles).size).toBe(2)
    expect(titles.some((title) => title.endsWith(': Ejaan judulnya salah'))).toBe(true)
  })

  it('takes "Tidak Bisa Dicoba" along only when the page shows an error', async () => {
    const before = (await problems()).length
    const noData = await record(sri, runCase('LOKER', 1), {
      result_status: 'BLOCKED',
      block_reason: 'DATA',
      notes: 'Data atau akun uji belum ada',
    })
    expect(noData.status).toBe(201)
    expect(noData.json.defect).toBeNull()
    expect(await problems()).toHaveLength(before)

    const error = {
      result_status: 'BLOCKED',
      block_reason: 'PAGE',
      notes: 'Halaman error atau tidak bisa dibuka - Error 500',
    }
    const noPhoto = await record(sri, runCase('LOKER', 1), error)
    expect(noPhoto.status).toBe(422)
    expect(noPhoto.json.error.details[0].message).toBe('EVIDENCE_REQUIRED')
    const saved = await record(sri, runCase('LOKER', 1), {
      ...error,
      evidence: [await sri.proof(project.code)],
    })
    expect(saved.json.defect.created).toBe(true)
    expect((await lead.get(`${P()}/defects/${saved.json.defect.id}`)).json).toMatchObject({
      actual_behavior: 'Halaman error atau tidak bisa dibuka - Error 500',
      linked_executions: [{ result_status: 'BLOCKED' }],
    })
  })

  it('leaves a passed result alone, and refuses a problem of another project', async () => {
    const before = (await problems()).length
    const passed = await record(sri, runCase('LOKER', 2), {
      result_status: 'PASSED',
      same_as_defect_id: (await problems())[0]!.id,
    })
    expect(passed.json.defect).toBeNull()
    expect(await problems()).toHaveLength(before)

    const attempts = async () =>
      Number(
        (
          await selectOne<{ n: number }>(
            h.pool,
            'SELECT COUNT(*) AS n FROM test_executions WHERE run_case_id = ?',
            [runCase('LOKER', 2)],
          )
        )?.n,
      )
    const saved = await attempts()
    const foreign = await record(sri, runCase('LOKER', 2), {
      result_status: 'FAILED',
      actual_result: 'Tidak tersimpan',
      evidence: [await sri.proof(project.code)],
      same_as_defect_id: '999999999',
    })
    expect(foreign.status).toBe(404)
    // Refused as a whole: no half-saved result either.
    expect(await attempts()).toBe(saved)
  })

  it('no longer offers a problem that was finished', async () => {
    const url = `${P()}/run-cases/${runCase('LOKER', 0)}/similar-problems`
    const [first] = (await sri.get(url)).json as { id: string }[]
    await lead.post(`${P()}/defects/${first!.id}/status`, {
      status_code: 'WONT_FIX',
      comment: 'Sesuai rancangan',
    })
    const offered = (await sri.get(url)).json as { id: string }[]
    expect(offered.map((p) => p.id)).not.toContain(first!.id)
  })

  it('tells UAT problems from other ones in the same list', async () => {
    const own = await lead.post(`${P()}/defects`, {
      title: 'Aduan lewat telepon',
      source_kind: 'USER_REPORT',
      evidence: [await lead.proof(project.code)],
    })
    expect(own.json.source_kind).toBe('USER_REPORT')
    const list = (await lead.get(`${P()}/defects?source=USER_REPORT`)).json
    expect(list.data).toHaveLength(1)
    expect(list.data[0]).toMatchObject({ id: own.json.id, source_kind: 'USER_REPORT' })
    const uat = (await lead.get(`${P()}/defects?source=UAT`)).json
    expect(uat.total).toBe((await problems()).length - 1)
  })
})
