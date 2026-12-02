import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Results and evidence without a UAT (ADR 0021): one routine run per Fase holds them, the
 * scenario page shows every attempt with who reported it, and the routine run never shows
 * up as a UAT.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let leadEmail: string
let user: Client
let fase: string
let caseId: string
const P = () => `/projects/${project.code}`

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  leadEmail = admin.email
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  const pengguna = await createUser(h.pool, { name: 'Pengguna Biasa' })
  await addMember(h.pool, project.id, pengguna.id, 'TESTER')
  user = new Client(h)
  await user.login(pengguna.email)

  fase = (
    await lead.post(`${P()}/cycles`, {
      cycle_code: 'FASE-R',
      title: 'Fase R',
      status_code: 'ACTIVE',
    })
  ).json.id
  await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' })
  const created = await lead.post(`${P()}/test-cases`, {
    module_code: 'LOKER',
    cycle_id: fase,
    title: 'Simpan loker',
    test_steps_text: '1. Buka form\n2. Simpan',
    expected_result: 'Tersimpan',
    case_status: 'READY',
  })
  expect(created.status).toBe(201)
  expect(created.json.latest_result).toBeNull()
  caseId = created.json.id
})

describe('recording a result without a UAT', () => {
  let target: { run_id: string; run_case_id: string }

  it('puts the scenario in its Fase routine run, once', async () => {
    const first = await lead.post(`${P()}/test-cases/${caseId}/routine`, {})
    expect(first.status).toBe(200)
    target = first.json
    const again = await lead.post(`${P()}/test-cases/${caseId}/routine`, {})
    expect(again.json).toEqual(target)

    const detail = (await lead.get(`${P()}/run-cases/${target.run_case_id}`)).json
    expect(detail.run).toMatchObject({ run_kind: 'ROUTINE', status_code: 'ACTIVE' })
    expect(detail.snapshot.title).toBe('Simpan loker')
  })

  it('is for the people who manage the project', async () => {
    expect((await user.post(`${P()}/test-cases/${caseId}/routine`, {})).status).toBe(403)
  })

  it('records who reported it: the account by default, or the name given', async () => {
    const mine = await lead.post(`${P()}/run-cases/${target.run_case_id}/executions`, {
      result_status: 'PASSED',
    })
    expect(mine.status).toBe(201)
    expect(mine.json.reporter).toEqual({ name: 'Rina Pengelola', email: leadEmail })

    const onBehalf = await lead.post(`${P()}/run-cases/${target.run_case_id}/executions`, {
      result_status: 'FAILED',
      actual_result: 'Tombol simpan diam saja',
      evidence: [await lead.proof(project.code)],
      reporter_name: 'Pak Joko',
      reporter_email: 'Joko@Contoh.invalid',
    })
    expect(onBehalf.status).toBe(201)
    expect(onBehalf.json.reporter).toEqual({ name: 'Pak Joko', email: 'joko@contoh.invalid' })
  })

  it('shows every attempt on the scenario page, newest first', async () => {
    const detail = (await lead.get(`${P()}/test-cases/${caseId}`)).json
    expect(detail.results.map((r: { result_status: string }) => r.result_status)).toEqual([
      'FAILED',
      'PASSED',
    ])
    expect(detail.results[0]).toMatchObject({
      run_kind: 'ROUTINE',
      attempt_number: 2,
      reporter: { name: 'Pak Joko', email: 'joko@contoh.invalid' },
    })
    expect(detail.used_in_runs).toEqual([
      expect.objectContaining({ run_kind: 'ROUTINE', latest_status: 'FAILED', attempts: 2 }),
    ])
    // The Fase › Fitur list shows the same newest result.
    expect(detail.latest_result).toMatchObject({ result_status: 'FAILED' })
    const list = (await lead.get(`${P()}/test-cases?page_size=100`)).json
    const row = list.data.find((r: { id: string }) => r.id === caseId)
    expect(row.latest_result).toMatchObject({ result_status: 'FAILED' })
    expect(row.latest_result.tested_at).toEqual(expect.any(String))
  })

  it('follows a new version of the scenario', async () => {
    const updated = await lead.patch(`${P()}/test-cases/${caseId}`, {
      title: 'Simpan loker baru',
      change_reason: 'Judul diperjelas',
    })
    expect(updated.status).toBe(200)
    const again = await lead.post(`${P()}/test-cases/${caseId}/routine`, {})
    expect(again.json).toEqual(target)
    const detail = (await lead.get(`${P()}/run-cases/${target.run_case_id}`)).json
    expect(detail.snapshot.title).toBe('Simpan loker baru')
    expect(detail.case_version).toBe(detail.current_case_version)
  })

  it('never shows up as a UAT', async () => {
    expect((await lead.get(`${P()}/uats`)).json).toEqual([])
    expect((await lead.get(`${P()}/uats/${target.run_id}`)).status).toBe(404)
    const phases = (await lead.get(`${P()}/phases`)).json
    const phase = phases.phases.find((p: { id: string | null }) => p.id === fase)
    expect(phase.uats).toBe(0)
  })
})
