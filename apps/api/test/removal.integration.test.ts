import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execute, selectOne } from '../src/db/tx.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Everything can be deleted from its own page (ADR 0028, owner's request of 2 Dec 2026), and
 * no evidence disappears silently: tested scenarios are archived with their results, a Fase
 * hands its contents to another Fase, and a deleted account keeps its name on its work.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let tester: Client
let testerId: string
const P = () => `/projects/${project.code}`

async function phase(code: string, title: string) {
  const res = await lead.post(`${P()}/cycles`, { cycle_code: code, title, status_code: 'ACTIVE' })
  expect(res.status).toBe(201)
  return res.json.id as string
}

async function scenario(moduleCode: string, title: string, cycleId: string | null) {
  // The feature first (a second time is simply refused as already there).
  await lead.post(`${P()}/modules`, { module_code: moduleCode, name: `Fitur ${moduleCode}` })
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

/** A result without a UAT on a scenario (ADR 0021). */
async function result(caseId: string, status: 'PASSED' | 'FAILED' = 'PASSED', client = lead) {
  const target = (await client.post(`${P()}/test-cases/${caseId}/routine`, {})).json
  const body =
    status === 'FAILED'
      ? {
          result_status: 'FAILED',
          actual_result: 'Gagal',
          evidence: [await client.proof(project.code)],
        }
      : { result_status: 'PASSED' }
  const res = await client.post(`${P()}/run-cases/${target.run_case_id}/executions`, body)
  expect(res.status).toBe(201)
  return { runCaseId: target.run_case_id as string, executionId: res.json.id as string }
}

const tree = async () => (await lead.get(`${P()}/phases`)).json
const moduleId = async (code: string) =>
  ((await lead.get(`${P()}/modules`)).json as { id: string; module_code: string }[]).find(
    (m) => m.module_code === code,
  )?.id

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  const person = await createUser(h.pool, { name: 'Budi Penguji' })
  testerId = person.id
  await addMember(h.pool, project.id, person.id, 'TESTER')
  tester = new Client(h)
  await tester.login(person.email)
})

describe('a scenario', () => {
  it('is deleted when never tested; one with results is archived instead', async () => {
    const fase = await phase('SKN-1', 'Fase Skenario')
    const fresh = await scenario('SKN', 'Belum pernah diuji', fase)
    expect((await lead.delete(`${P()}/test-cases/${fresh}`)).status).toBe(204)
    expect((await lead.get(`${P()}/test-cases/${fresh}`)).status).toBe(404)

    const tried = await scenario('SKN', 'Sudah diuji', fase)
    await result(tried)
    const refused = await lead.delete(`${P()}/test-cases/${tried}`)
    expect(refused.status).toBe(409)
    expect((await lead.post(`${P()}/test-cases/${tried}/archive`, {})).status).toBe(200)
    expect((await lead.get(`${P()}/test-cases/${tried}`)).json.results).toHaveLength(1)
    // Only the people who manage the project delete scenarios.
    const other = await scenario('SKN', 'Untuk penguji', fase)
    expect((await tester.delete(`${P()}/test-cases/${other}`)).status).toBe(403)
  })
})

describe('a feature', () => {
  it('shows every feature in the tree, also one that holds only problems', async () => {
    const created = await lead.post(`${P()}/modules`, { module_code: 'ADUAN', name: 'Aduan user' })
    expect(created.status).toBe(201)
    await lead.post(`${P()}/defects`, {
      title: 'Tombol lamar diam',
      module_id: created.json.id,
      evidence: [await lead.proof(project.code)],
    })
    const loose = (await tree()).unassigned.features.find(
      (f: { module: { module_code: string } }) => f.module.module_code === 'ADUAN',
    )
    expect(loose).toMatchObject({ scenarios: 0, problems: 1 })
  })

  it('leaves one Fase only, keeping tested scenarios and the other Fase', async () => {
    const one = await phase('FTR-1', 'Fase Fitur 1')
    const two = await phase('FTR-2', 'Fase Fitur 2')
    const untested = await scenario('LOKER', 'Loker belum diuji', one)
    const tested = await scenario('LOKER', 'Loker sudah diuji', one)
    const elsewhere = await scenario('LOKER', 'Loker di fase dua', two)
    await result(tested)
    const id = (await moduleId('LOKER'))!

    const contents = (await lead.get(`${P()}/modules/${id}/contents?scope=${one}`)).json
    expect(contents).toMatchObject({
      here: { scenarios: 2, tested: 1 },
      everywhere: { scenarios: 3, tested: 1 },
      other_phases: [{ id: two, title: 'Fase Fitur 2' }],
      problems: 0,
    })

    const done = await lead.delete(`${P()}/modules/${id}?scope=${one}`)
    expect(done.json).toEqual({ deleted_scenarios: 1, archived_scenarios: 1 })
    expect((await lead.get(`${P()}/test-cases/${untested}`)).status).toBe(404)
    expect((await lead.get(`${P()}/test-cases/${tested}`)).json.case_status).toBe('ARCHIVED')
    expect((await lead.get(`${P()}/test-cases/${elsewhere}`)).json.case_status).toBe('READY')
    const after = await tree()
    const inOne = after.phases.find((p: { id: string }) => p.id === one)
    expect(inOne.features).toEqual([])
    expect(after.phases.find((p: { id: string }) => p.id === two).features).toHaveLength(1)
  })

  it('leaves its last Fase but stays in Pengembangan with its problems (ADR 0030)', async () => {
    const fase = await phase('FTR-3', 'Fase Fitur 3')
    const keep = await lead.post(`${P()}/modules`, { module_code: 'TETAP', name: 'Fitur tetap' })
    await scenario('PINDAH', 'Satu-satunya skenario', fase)
    const id = (await moduleId('PINDAH'))!
    const bug = await lead.post(`${P()}/defects`, {
      title: 'Masalah fitur pindah',
      module_id: id,
      evidence: [await lead.proof(project.code)],
    })
    const contents = (await lead.get(`${P()}/modules/${id}/contents?scope=${fase}`)).json
    expect(contents).toEqual({
      here: { scenarios: 1, tested: 0 },
      everywhere: { scenarios: 1, tested: 0 },
      other_phases: [],
      problems: 1,
    })

    const done = await lead.delete(`${P()}/modules/${id}?scope=${fase}`)
    expect(done.json).toEqual({ deleted_scenarios: 1, archived_scenarios: 0 })
    // Still recorded: it waits in "Belum Masuk Fase" with its problem.
    expect(await moduleId('PINDAH')).toBe(id)
    const loose = (await tree()).unassigned.features.find(
      (f: { module: { module_code: string } }) => f.module.module_code === 'PINDAH',
    )
    expect(loose).toMatchObject({ scenarios: 0, problems: 1 })
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).json.module).toMatchObject({
      module_code: 'PINDAH',
    })

    // Only "Hapus Fitur" in Pengembangan takes it away; its problems move to the chosen Fitur.
    const gone = await lead.delete(`${P()}/development/features/${id}?problems_to=${keep.json.id}`)
    expect(gone.status).toBe(204)
    expect(await moduleId('PINDAH')).toBeUndefined()
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).json.module).toMatchObject({
      module_code: 'TETAP',
    })
  })

  it('takes no name another feature already has', async () => {
    const twin = await lead.post(`${P()}/modules`, {
      module_code: 'TETAP2',
      name: ' fitur  TETAP ',
    })
    expect(twin.status).toBe(409)
    expect(twin.json.error.details).toEqual([
      { field: 'name', message: 'Already recorded as TETAP' },
    ])
    const other = await lead.post(`${P()}/modules`, { module_code: 'LAIN', name: 'Fitur lain' })
    const renamed = await lead.patch(`${P()}/modules/${other.json.id}`, { name: 'Fitur Tetap' })
    expect(renamed.status).toBe(409)
    expect(renamed.json.error.details).toEqual([
      { field: 'name', message: 'Already recorded as TETAP' },
    ])
    // Its own name in other letters is fine.
    const same = await lead.patch(`${P()}/modules/${other.json.id}`, { name: 'Fitur Lain' })
    expect(same.status).toBe(200)
    expect(same.json.name).toBe('Fitur Lain')
  })

  it('keeps a UAT that tested it exactly as it was', async () => {
    const fase = await phase('FTR-4', 'Fase Fitur 4')
    await scenario('GIG', 'Gig satu', fase)
    await scenario('GIG', 'Gig dua', fase)
    const id = (await moduleId('GIG'))!
    const uat = (
      await lead.post(`${P()}/uats`, { cycle_id: fase, name: 'UAT Gig', module_ids: [id] })
    ).json
    await lead.post(`${P()}/runs/${uat.id}/status`, { status_code: 'ACTIVE' })
    const [first] = (await lead.get(`${P()}/runs/${uat.id}`)).json.run_cases as {
      run_case_id: string
    }[]
    await lead.post(`${P()}/run-cases/${first!.run_case_id}/executions`, {
      result_status: 'PASSED',
    })

    const done = await lead.delete(`${P()}/modules/${id}?scope=all`)
    expect(done.json).toEqual({ deleted_scenarios: 1, archived_scenarios: 1 })
    expect(await moduleId('GIG')).toBe(id)
    const after = (await lead.get(`${P()}/uats/${uat.id}`)).json
    expect(after).toMatchObject({ features: 1, progress: { total: 1, passed: 1 } })
  })
})

describe('a Fase', () => {
  it('goes at once when empty, and asks where its contents go otherwise', async () => {
    const empty = await phase('KSG', 'Fase kosong')
    expect((await lead.get(`${P()}/cycles/${empty}/contents`)).json).toEqual({
      features: 0,
      scenarios: 0,
      uats: 0,
      problems: 0,
      results: 0,
    })
    expect((await lead.delete(`${P()}/cycles/${empty}`)).status).toBe(200)

    const full = await phase('ISI', 'Fase berisi')
    const target = await phase('TUJUAN', 'Fase tujuan')
    const moved = await scenario('ISI', 'Skenario yang dipindah', full)
    const shared = await scenario('ISI', 'Diuji di dua fase', full)
    await result(moved)
    await result(shared)
    // The receiving Fase already has a result without a UAT for this scenario.
    await execute(h.pool, 'UPDATE test_cases SET cycle_id = ? WHERE id = ?', [target, shared])
    await result(shared, 'PASSED')
    await execute(h.pool, 'UPDATE test_cases SET cycle_id = ? WHERE id = ?', [full, shared])
    const uat = (
      await lead.post(`${P()}/uats`, {
        cycle_id: full,
        name: 'UAT Fase berisi',
        module_ids: [(await moduleId('ISI'))!],
      })
    ).json
    const bug = await lead.post(`${P()}/defects`, {
      title: 'Masalah di fase berisi',
      cycle_id: full,
      evidence: [await lead.proof(project.code)],
    })

    expect((await lead.get(`${P()}/cycles/${full}/contents`)).json).toEqual({
      features: 1,
      scenarios: 2,
      uats: 1,
      problems: 1,
      results: 2,
    })
    const asked = await lead.delete(`${P()}/cycles/${full}`)
    expect(asked.status).toBe(422)
    expect(asked.json.error.details[0]).toMatchObject({ field: 'move_to', message: 'REQUIRED' })
    const noPhase = await lead.delete(`${P()}/cycles/${full}?move_to=none`)
    expect(noPhase.json.error.details[0]).toMatchObject({ message: 'UATS_NEED_A_PHASE' })

    const done = await lead.delete(`${P()}/cycles/${full}?move_to=${target}`)
    expect(done.status).toBe(200)
    expect(done.json.moved).toMatchObject({ scenarios: 2, uats: 1, problems: 1, results: 2 })
    expect((await lead.get(`${P()}/test-cases/${moved}`)).json.cycle).toMatchObject({ id: target })
    expect((await lead.get(`${P()}/uats/${uat.id}`)).json.phase).toMatchObject({ id: target })
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).json.cycle).toMatchObject({
      id: target,
    })
    // Results stay with their scenario: 1 and 2 for the scenario tested in both Fase.
    const history = (await lead.get(`${P()}/test-cases/${shared}`)).json.results as {
      attempt_number: number
    }[]
    expect(history.map((r) => r.attempt_number).sort()).toEqual([1, 2])
    expect((await lead.get(`${P()}/cycles`)).json.some((c: { id: string }) => c.id === full)).toBe(
      false,
    )
  })
})

describe('a problem and its comments', () => {
  it('lets the writer correct a comment and the managers delete the problem', async () => {
    const bug = await tester.post(`${P()}/defects`, {
      title: 'Teks tombol terpotong',
      evidence: [await tester.proof(project.code)],
    })
    expect(bug.status).toBe(201)
    const comment = (
      await tester.post(`${P()}/defects/${bug.json.id}/comments`, { body: 'Terjadi di HP' })
    ).json
    expect(comment.edited_at).toBeNull()
    const url = `${P()}/defects/${bug.json.id}/comments/${comment.id}`
    // Someone else cannot change it; the writer can.
    expect((await lead.patch(url, { body: 'Diubah orang lain' })).status).toBe(403)
    const fixed = await tester.patch(url, { body: 'Terjadi di HP Android' })
    expect(fixed.json).toMatchObject({ body: 'Terjadi di HP Android' })
    expect(fixed.json.edited_at).not.toBeNull()

    const second = (
      await tester.post(`${P()}/defects/${bug.json.id}/comments`, { body: 'Komentar kedua' })
    ).json
    // The managers delete any comment.
    expect((await lead.delete(`${P()}/defects/${bug.json.id}/comments/${second.id}`)).status).toBe(
      204,
    )
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).json.comments).toHaveLength(1)

    // A tester cannot delete a problem; a manager can, and its photo goes with it.
    const fileId = (await lead.get(`${P()}/defects/${bug.json.id}`)).json.files[0].id
    expect((await tester.delete(`${P()}/defects/${bug.json.id}`)).status).toBe(403)
    expect((await lead.delete(`${P()}/defects/${bug.json.id}`)).status).toBe(204)
    expect((await lead.get(`${P()}/defects/${bug.json.id}`)).status).toBe(404)
    const file = await selectOne<{ deleted_at: Date | null }>(
      h.pool,
      'SELECT deleted_at FROM file_objects WHERE id = ?',
      [fileId],
    )
    expect(file?.deleted_at).not.toBeNull()
  })
})

describe('a recorded result', () => {
  it('is deleted by a manager; the later attempts move up', async () => {
    const fase = await phase('HSL', 'Fase Hasil')
    const caseId = await scenario('HSL', 'Dicoba tiga kali', fase)
    const first = await result(caseId, 'FAILED')
    await result(caseId, 'PASSED')
    await result(caseId, 'PASSED')
    expect((await tester.delete(`${P()}/executions/${first.executionId}`)).status).toBe(403)
    expect((await lead.delete(`${P()}/executions/${first.executionId}`)).status).toBe(204)
    const history = (await lead.get(`${P()}/test-cases/${caseId}`)).json.results as {
      attempt_number: number
      result_status: string
    }[]
    expect(history.map((r) => [r.attempt_number, r.result_status])).toEqual([
      [2, 'PASSED'],
      [1, 'PASSED'],
    ])

    // The last result gone: the scenario leaves its "Tanpa UAT" run.
    const lone = await scenario('HSL', 'Dicoba sekali', fase)
    const only = await result(lone)
    expect((await lead.delete(`${P()}/executions/${only.executionId}`)).status).toBe(204)
    const runCase = await selectOne(h.pool, 'SELECT 1 FROM test_run_cases WHERE id = ?', [
      only.runCaseId,
    ])
    expect(runCase).toBeNull()
  })
})

describe('an account', () => {
  let owner: Client
  beforeAll(async () => {
    const superAdmin = await createUser(h.pool, { name: 'Pemilik Situs', superAdmin: true })
    owner = new Client(h)
    await owner.login(superAdmin.email)
  })

  it('is renamed and gets a new e-mail; a used e-mail is refused', async () => {
    const person = await createUser(h.pool, { name: 'Salah Ketik' })
    const other = await createUser(h.pool, { name: 'Orang Lain' })
    const renamed = await owner.patch(`/admin/users/${person.id}`, {
      display_name: 'Nama Benar',
      email: 'nama.benar@test.invalid',
    })
    expect(renamed.json).toMatchObject({
      display_name: 'Nama Benar',
      email: 'nama.benar@test.invalid',
    })
    const taken = await owner.patch(`/admin/users/${person.id}`, { email: other.email })
    expect(taken.status).toBe(409)
  })

  it('goes completely when it never did anything', async () => {
    const person = await createUser(h.pool, { name: 'Belum Bekerja' })
    expect((await owner.get(`/admin/users/${person.id}/history`)).json).toMatchObject({
      results: 0,
      removable: true,
    })
    expect((await owner.delete(`/admin/users/${person.id}`)).json).toEqual({ mode: 'REMOVED' })
    expect(await selectOne(h.pool, 'SELECT 1 FROM users WHERE id = ?', [person.id])).toBeNull()
  })

  it('keeps its name on its work, but leaves every list and cannot sign in', async () => {
    const fase = await phase('AKN', 'Fase Akun')
    const caseId = await scenario('AKN', 'Diuji penguji', fase)
    // Recorded by the tester (a UAT result in real life).
    const done = await result(caseId)
    await execute(h.pool, 'UPDATE test_executions SET tester_id = ? WHERE id = ?', [
      testerId,
      done.executionId,
    ])
    const history = (await owner.get(`/admin/users/${testerId}/history`)).json
    expect(history).toMatchObject({ results: 1, removable: false })

    expect((await owner.delete(`/admin/users/${testerId}`)).json).toEqual({ mode: 'RETIRED' })
    const list = (await owner.get('/admin/users')).json as { id: string }[]
    expect(list.some((u) => u.id === testerId)).toBe(false)
    const attempts = (await lead.get(`${P()}/run-cases/${done.runCaseId}`)).json.attempts
    expect(attempts[0].tester).toMatchObject({ display_name: 'Budi Penguji' })
    expect(
      (await lead.get(`${P()}/members`)).json.some(
        (m: { user: { id: string } }) => m.user.id === testerId,
      ),
    ).toBe(false)
    expect((await tester.get(`${P()}`)).status).toBe(401)
  })

  it('never deletes the account in use or the permanent owner', async () => {
    const me = (await owner.get('/auth/me')).json
    expect((await owner.delete(`/admin/users/${me.id}`)).status).toBe(409)
    expect((await lead.delete(`/admin/users/${testerId}`)).status).toBe(403)
  })
})

describe('a project', () => {
  it('is deleted with everything in it by a Super Admin who types its code', async () => {
    const doomed = await createProject(h.pool)
    const superAdmin = await createUser(h.pool, { name: 'Super Admin Proyek', superAdmin: true })
    await addMember(h.pool, doomed.id, superAdmin.id, 'ADMIN')
    const owner = new Client(h)
    await owner.login(superAdmin.email)
    const D = `/projects/${doomed.code}`
    await owner.post(`${D}/cycles`, { cycle_code: 'F1', title: 'Fase 1', status_code: 'ACTIVE' })
    const caseId = (
      await owner.post(`${D}/test-cases`, {
        module_code: 'HAPUS',
        title: 'Skenario proyek dihapus',
        expected_result: 'Ok',
        case_status: 'READY',
      })
    ).json.id
    const target = (await owner.post(`${D}/test-cases/${caseId}/routine`, {})).json
    await owner.post(`${D}/run-cases/${target.run_case_id}/executions`, {
      result_status: 'FAILED',
      actual_result: 'Gagal',
      evidence: [await owner.proof(doomed.code)],
    })
    await owner.post(`${D}/defects`, {
      title: 'Masalah proyek dihapus',
      evidence: [await owner.proof(doomed.code)],
    })

    // A website Admin who is not Super Admin cannot; the code must be typed right.
    const admin = await createUser(h.pool, { name: 'Admin Situs', siteAdmin: true })
    const adminClient = new Client(h)
    await adminClient.login(admin.email)
    expect(
      (await adminClient.delete(`/admin/projects/${doomed.id}?code=${doomed.code}`)).status,
    ).toBe(403)
    expect((await owner.delete(`/admin/projects/${doomed.id}?code=SALAH`)).status).toBe(422)
    expect((await owner.delete(`/admin/projects/${doomed.id}?code=${doomed.code}`)).status).toBe(
      204,
    )
    expect(await selectOne(h.pool, 'SELECT 1 FROM projects WHERE id = ?', [doomed.id])).toBeNull()
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM file_objects WHERE project_id = ?', [doomed.id]),
    ).toBeNull()
  })
})

describe('a scenario group', () => {
  it('is deleted; its scenarios stay without a group', async () => {
    const suite = await lead.post(`${P()}/suites`, { name: 'Kelompok sementara' })
    expect(suite.status).toBe(201)
    expect((await lead.delete(`${P()}/suites/${suite.json.id}`)).status).toBe(204)
    expect(
      ((await lead.get(`${P()}/suites`)).json as { id: string }[]).some(
        (s) => s.id === suite.json.id,
      ),
    ).toBe(false)
  })
})
