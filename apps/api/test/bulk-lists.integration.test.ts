import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { selectOne } from '../src/db/tx.js'
import {
  addMember,
  Client,
  createHarness,
  createProject,
  createUser,
  unique,
} from './support/harness.js'

/**
 * Bulk add, edit and delete on every list (ADR 0032, owner's request of 1 Jan 2027). Every
 * item goes through its own single-item function, so the rules cannot differ; an item the
 * rules refuse is skipped with its reason, and a dry run reports exactly what the real run does.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let tester: Client
const P = () => `/projects/${project.code}`
const soon = () => new Date(Date.now() + 24 * 3_600_000).toISOString()

async function phase(code: string, title = code) {
  const res = await lead.post(`${P()}/cycles`, { cycle_code: code, title, status_code: 'ACTIVE' })
  expect(res.status).toBe(201)
  return res.json.id as string
}

async function features(...codes: string[]) {
  const res = await lead.post(`${P()}/development/features`, {
    features: codes.map((code) => ({ module_code: code, name: `Fitur ${code}` })),
  })
  expect(res.status).toBe(201)
  const ids: Record<string, string> = {}
  for (const f of res.json as { module: { id: string; module_code: string } }[]) {
    ids[f.module.module_code] = f.module.id
  }
  return ids
}

async function scenario(moduleCode: string, title: string, cycleId: string | null) {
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

async function passed(caseId: string) {
  const target = (await lead.post(`${P()}/test-cases/${caseId}/routine`, {})).json
  const res = await lead.post(`${P()}/run-cases/${target.run_case_id}/executions`, {
    result_status: 'PASSED',
  })
  expect(res.status).toBe(201)
}

const count = async (sql: string, params: unknown[]) =>
  Number((await selectOne<{ n: number }>(h.pool, sql, params))?.n ?? 0)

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

describe('Hapus Sekaligus', () => {
  it('deletes untested scenarios, archives tested ones, and a dry run changes nothing', async () => {
    const fase = await phase('HPS-1')
    await features('HPS')
    const fresh = await scenario('HPS', 'Belum diuji', fase)
    const tested = await scenario('HPS', 'Sudah diuji', fase)
    await passed(tested)
    const body = { ids: [fresh, tested, '999999999'] }

    const dry = await lead.post(`${P()}/bulk/scenarios/delete`, { ...body, dry_run: true })
    expect(dry.status).toBe(200)
    expect(dry.json.outcomes).toEqual({ DELETED: 1, ARCHIVED: 1 })
    expect(dry.json.skipped).toEqual([{ id: '999999999', code: '', reason: 'NOT_FOUND' }])
    expect((await lead.get(`${P()}/test-cases/${fresh}`)).status).toBe(200)

    const real = await lead.post(`${P()}/bulk/scenarios/delete`, body)
    expect(real.json).toEqual(dry.json)
    expect((await lead.get(`${P()}/test-cases/${fresh}`)).status).toBe(404)
    expect((await lead.get(`${P()}/test-cases/${tested}`)).json.case_status).toBe('ARCHIVED')
  })

  it('moves the contents of deleted Fase to the chosen Fase', async () => {
    const keep = await phase('TJN-1', 'Fase Tujuan')
    const a = await phase('HPS-A')
    const b = await phase('HPS-B')
    await features('PND')
    const moved = await scenario('PND', 'Pindah', a)
    await passed(moved)

    const dry = await lead.post(`${P()}/bulk/phases/delete`, {
      ids: [a, b],
      dry_run: true,
      options: { move_to: keep },
    })
    expect(dry.json.outcomes).toEqual({ DELETED: 2 })
    expect(dry.json.effects.moved_scenarios).toBe(1)

    const real = await lead.post(`${P()}/bulk/phases/delete`, {
      ids: [a, b],
      options: { move_to: keep },
    })
    expect(real.json).toEqual(dry.json)
    const cycle = await selectOne<{ cycle_id: string }>(
      h.pool,
      'SELECT cycle_id FROM test_cases WHERE id = ?',
      [moved],
    )
    expect(String(cycle?.cycle_id)).toBe(keep)
    // The target itself can never be among the deleted.
    const self = await lead.post(`${P()}/bulk/phases/delete`, {
      ids: [keep],
      options: { move_to: keep },
    })
    expect(self.status).toBe(422)
  })

  it('skips a refused item on its own and deletes the rest (one savepoint per item)', async () => {
    const fase = await phase('SVP-1')
    const ids = await features('SVP', 'SVQ')
    await scenario('SVP', 'Masih punya skenario', fase)
    const res = await lead.post(`${P()}/bulk/dev_features/delete`, {
      ids: [ids.SVP, ids.SVQ],
      options: { problems_to: null },
    })
    expect(res.status).toBe(200)
    expect(res.json.outcomes).toEqual({ DELETED: 1 })
    expect(res.json.skipped).toEqual([{ id: ids.SVP, code: 'SVP', reason: 'FEATURE_IN_USE' }])
    expect(await count('SELECT COUNT(*) AS n FROM modules WHERE id = ?', [ids.SVQ])).toBe(0)
    expect(await count('SELECT COUNT(*) AS n FROM modules WHERE id = ?', [ids.SVP])).toBe(1)
  })

  it('asks the single route permission, and takes at most 200 ids per request', async () => {
    const fase = await phase('IZN-1')
    const denied = await tester.post(`${P()}/bulk/phases/delete`, {
      ids: [fase],
      options: { move_to: 'none' },
    })
    expect(denied.status).toBe(403)
    const many = Array.from({ length: 201 }, (_, i) => String(i + 1))
    expect((await lead.post(`${P()}/bulk/scenarios/delete`, { ids: many })).status).toBe(422)
    expect((await lead.post(`${P()}/bulk/nothing/delete`, { ids: ['1'] })).status).toBe(404)
  })
})

describe('Ubah Sekaligus', () => {
  it('changes the status of many Fase; one that already has it is counted as such', async () => {
    const a = await phase('UBH-A')
    const b = await phase('UBH-B')
    const res = await lead.post(`${P()}/bulk/phases/update`, {
      ids: [a, b],
      changes: { status_code: 'COMPLETED' },
    })
    expect(res.json).toEqual({ updated: 2, unchanged: 0, skipped: [] })
    const again = await lead.post(`${P()}/bulk/phases/update`, {
      ids: [a],
      changes: { status_code: 'COMPLETED' },
    })
    expect(again.json).toEqual({ updated: 0, unchanged: 1, skipped: [] })
    // A Fase cannot be locked, and a change this list does not take is refused.
    const locked = await lead.post(`${P()}/bulk/phases/update`, {
      ids: [a],
      changes: { status_code: 'LOCKED' },
    })
    expect(locked.status).toBe(422)
    const wrong = await lead.post(`${P()}/bulk/phases/update`, {
      ids: [a],
      changes: { revoked: true },
    })
    expect(wrong.status).toBe(422)
  })

  it('moves participants to a group and blocks table cards', async () => {
    const fase = await phase('PST-1')
    const ids = await features('PST')
    expect(
      (await lead.post(`${P()}/phases/${fase}/features`, { module_ids: [ids.PST] })).status,
    ).toBe(201)
    const uat = (
      await lead.post(`${P()}/uats`, { cycle_id: fase, name: 'UAT Peserta', module_ids: [ids.PST] })
    ).json.id as string
    const people = (
      await lead.post(`${P()}/uats/${uat}/participants`, {
        people: [{ name: 'Ibu Ani' }, { name: 'Pak Dedi' }],
      })
    ).json as { id: string }[]
    const group = (
      await lead.post(`${P()}/uats/${uat}/groups`, {
        name: 'Meja 1',
        module_ids: [],
        valid_until: soon(),
      })
    ).json as { id: string }
    const moved = await lead.post(`${P()}/bulk/participants/update`, {
      ids: people.map((p) => p.id),
      changes: { group_id: group.id },
      options: { uat_id: uat },
    })
    expect(moved.json).toEqual({ updated: 2, unchanged: 0, skipped: [] })
    const blocked = await lead.post(`${P()}/bulk/tables/update`, {
      ids: [group.id],
      changes: { revoked: true },
      options: { uat_id: uat },
    })
    expect(blocked.json).toEqual({ updated: 1, unchanged: 0, skipped: [] })
    const noUat = await lead.post(`${P()}/bulk/tables/update`, {
      ids: [group.id],
      changes: { revoked: true },
    })
    expect(noUat.status).toBe(422)
  })
})

describe('Tambah Sekaligus', () => {
  it('checks every row first, then adds only what is ready', async () => {
    await phase('TBH-0', 'Sudah Ada')
    const rows = [
      { cycle_code: 'tbh-1', title: 'Fase Satu', status_code: 'Berjalan', starts_on: '01/02/2027' },
      { cycle_code: 'TBH-1', title: 'Kembar' },
      { cycle_code: 'TBH-0', title: 'Sudah Ada' },
      { cycle_code: 'TBH-2', title: '' },
      { cycle_code: 'TBH-3', title: 'Tanggal Salah', ends_on: '31/02/2027' },
    ]
    const dry = await lead.post(`${P()}/bulk/phases/create`, { rows, dry_run: true })
    expect(dry.status).toBe(200)
    expect(dry.json.rows).toEqual([
      { row: 1, outcome: 'CREATED', label: 'TBH-1' },
      { row: 2, outcome: 'SKIPPED', label: 'TBH-1', reason: 'DUPLICATE', field: 'cycle_code' },
      { row: 3, outcome: 'SKIPPED', label: 'TBH-0', reason: 'EXISTS', field: 'cycle_code' },
      { row: 4, outcome: 'SKIPPED', label: 'TBH-2', reason: 'REQUIRED', field: 'title' },
      { row: 5, outcome: 'SKIPPED', label: 'TBH-3', reason: 'INVALID_DATE', field: 'ends_on' },
    ])
    expect(
      await count('SELECT COUNT(*) AS n FROM test_cycles WHERE project_id = ? AND cycle_code = ?', [
        project.id,
        'TBH-1',
      ]),
    ).toBe(0)
    const real = await lead.post(`${P()}/bulk/phases/create`, { rows })
    expect(real.json).toEqual({ ...dry.json, created: 1 })
    const made = await selectOne<{ status_code: string; starts_on: string }>(
      h.pool,
      "SELECT status_code, DATE_FORMAT(starts_on, '%Y-%m-%d') AS starts_on FROM test_cycles WHERE project_id = ? AND cycle_code = 'TBH-1'",
      [project.id],
    )
    expect(made).toEqual({ status_code: 'ACTIVE', starts_on: '2027-02-01' })
  })

  it('adds UATs with every Fitur folder of their Fase when no codes are given', async () => {
    const fase = await phase('UAT-9')
    const ids = await features('UTA', 'UTB', 'UTC')
    await lead.post(`${P()}/phases/${fase}/features`, { module_ids: [ids.UTA, ids.UTB] })
    // A folder also comes from a scenario saved in that Fase, without Masukkan Fitur.
    await scenario('UTC', 'Skenario di Fase', fase)
    const res = await lead.post(`${P()}/bulk/uats/create`, {
      rows: [
        { name: 'UAT Semua', cycle_code: 'UAT-9' },
        { name: 'UAT Satu', cycle_code: 'UAT-9', feature_codes: 'UTA' },
        { name: 'UAT Salah', cycle_code: 'TIDAK-ADA' },
        { name: 'UAT Fitur Salah', cycle_code: 'UAT-9', feature_codes: 'UTA, XXX' },
      ],
    })
    expect(res.json.created).toBe(2)
    expect(res.json.rows.map((r: { reason?: string }) => r.reason ?? 'CREATED')).toEqual([
      'CREATED',
      'CREATED',
      'UNKNOWN_PHASE',
      'UNKNOWN_FEATURE',
    ])
    const all = await selectOne<{ id: string }>(
      h.pool,
      "SELECT id FROM test_runs WHERE project_id = ? AND name = 'UAT Semua'",
      [project.id],
    )
    expect(await count('SELECT COUNT(*) AS n FROM uat_features WHERE run_id = ?', [all?.id])).toBe(
      3,
    )
  })

  it('adds members: existing accounts, new accounts with a name, and says which need one', async () => {
    const boss = await createUser(h.pool, { name: 'Kepala Proyek' })
    await addMember(h.pool, project.id, boss.id, 'ADMIN')
    const admin = new Client(h)
    await admin.login(boss.email)
    const known = await createUser(h.pool, { name: 'Sari Terdaftar' })
    const fresh = `${unique('baru').toLowerCase()}@test.invalid`
    const nameless = `${unique('tanpa').toLowerCase()}@test.invalid`
    const rows = [
      { email: known.email },
      { email: fresh, display_name: 'Orang Baru' },
      { email: nameless },
    ]
    // Only an Admin adds members; a QA lead is refused like the single Add.
    expect((await lead.post(`${P()}/bulk/members/create`, { rows })).status).toBe(403)
    const res = await admin.post(`${P()}/bulk/members/create`, { rows })
    expect(res.json.rows).toEqual([
      { row: 1, outcome: 'CREATED', label: known.email },
      { row: 2, outcome: 'CREATED', label: fresh },
      { row: 3, outcome: 'SKIPPED', label: nameless, reason: 'NO_ACCOUNT', field: 'email' },
    ])
    const again = await admin.post(`${P()}/bulk/members/create`, { rows: [{ email: known.email }] })
    expect(again.json.rows[0]).toMatchObject({ outcome: 'SKIPPED', reason: 'EXISTS' })
  })
})

describe('Administrasi', () => {
  let superClient: Client
  let siteClient: Client
  let superId: string

  beforeAll(async () => {
    const owner = await createUser(h.pool, { name: 'Pemilik Situs', superAdmin: true })
    superId = owner.id
    superClient = new Client(h)
    await superClient.login(owner.email)
    const site = await createUser(h.pool, { name: 'Admin Situs', siteAdmin: true })
    siteClient = new Client(h)
    await siteClient.login(site.email)
  })

  it('adds projects in bulk (Admin), archives them (Admin) and deletes them (Super Admin only)', async () => {
    const code = `BLK${Date.now() % 100000}`
    const added = await siteClient.post('/admin/bulk/projects/create', {
      rows: [
        { project_code: code, name: 'Proyek Massal' },
        { project_code: `${code}B`, name: 'Proyek Massal B' },
      ],
    })
    expect(added.status).toBe(200)
    expect(added.json.created).toBe(2)
    const ids = [
      await selectOne<{ id: string }>(h.pool, 'SELECT id FROM projects WHERE project_code = ?', [
        code,
      ]),
      await selectOne<{ id: string }>(h.pool, 'SELECT id FROM projects WHERE project_code = ?', [
        `${code}B`,
      ]),
    ].map((row) => String(row?.id))
    const archived = await siteClient.post('/admin/bulk/projects/update', {
      ids,
      changes: { is_archived: true },
    })
    expect(archived.json).toEqual({ updated: 2, unchanged: 0, skipped: [] })
    expect(
      (await siteClient.post('/admin/bulk/projects/delete', { ids, options: { confirm_count: 2 } }))
        .status,
    ).toBe(403)
    expect((await superClient.post('/admin/bulk/projects/delete', { ids })).status).toBe(422)
    const dry = await superClient.post('/admin/bulk/projects/delete', {
      ids,
      dry_run: true,
      options: { confirm_count: 2 },
    })
    expect(dry.json.outcomes).toEqual({ DELETED: 2 })
    const real = await superClient.post('/admin/bulk/projects/delete', {
      ids,
      options: { confirm_count: 2 },
    })
    expect(real.json.outcomes).toEqual({ DELETED: 2 })
    expect(await count(`SELECT COUNT(*) AS n FROM projects WHERE id IN (?, ?)`, ids)).toBe(0)
  })

  it('leaves the Super Admin’s own account alone in a bulk change, with the reason', async () => {
    const other = await createUser(h.pool, { name: 'Akun Dinonaktifkan' })
    const off = await superClient.post('/admin/bulk/users/update', {
      ids: [superId, other.id],
      changes: { is_active: false },
    })
    expect(off.status).toBe(200)
    expect(off.json.updated).toBe(1)
    expect(off.json.skipped).toEqual([
      { id: superId, code: expect.any(String), reason: 'OWN_ACCOUNT' },
    ])
    const role = await superClient.post('/admin/bulk/users/update', {
      ids: [superId, other.id],
      changes: { system_role: 'ADMIN' },
    })
    expect(role.json.updated).toBe(1)
    expect(role.json.skipped.map((s: { reason: string }) => s.reason)).toEqual(['OWN_ACCOUNT'])
    // The same role as now is simply already so, also for the own account.
    const same = await superClient.post('/admin/bulk/users/update', {
      ids: [superId],
      changes: { system_role: 'SUPER_ADMIN' },
    })
    expect(same.json).toEqual({ updated: 0, unchanged: 1, skipped: [] })
    // The own session still works: nothing was switched off or taken away.
    expect((await superClient.get('/admin/users')).status).toBe(200)
  })

  it('never deletes the Super Admin’s own account in a bulk delete', async () => {
    const other = await createUser(h.pool, { name: 'Akun Tak Terpakai' })
    const res = await superClient.post('/admin/bulk/users/delete', {
      ids: [superId, other.id],
      options: { confirm_count: 2 },
    })
    expect(res.status).toBe(200)
    expect(res.json.outcomes).toEqual({ DELETED: 1 })
    expect(res.json.skipped).toEqual([
      { id: superId, code: expect.any(String), reason: 'OWN_ACCOUNT' },
    ])
  })
})

describe('every list', () => {
  it('answers a dry run of Hapus Sekaligus, naming an unknown id as not found', async () => {
    const fase = await phase('SAPU-1')
    const ids = await features('SAPU')
    await lead.post(`${P()}/phases/${fase}/features`, { module_ids: [ids.SAPU] })
    const uat = (
      await lead.post(`${P()}/uats`, { cycle_id: fase, name: 'UAT Sapu', module_ids: [ids.SAPU] })
    ).json.id as string
    // A problem always carries a photo or file (ADR evidence-required).
    const made = await lead.post(`${P()}/defects`, {
      title: 'Masalah uji',
      evidence: [await lead.proof(project.code)],
    })
    expect(made.status).toBe(201)
    const defect = made.json.id as string
    const options: Record<string, object> = {
      phases: { move_to: 'none' },
      phase_features: { scope: fase },
      participants: { uat_id: uat },
      tables: { uat_id: uat },
      run_cases: { uat_id: uat },
      comments: { defect_id: defect },
    }
    const kinds = [
      'phases',
      'phase_features',
      'dev_features',
      'dev_rows',
      'scenarios',
      'uats',
      'participants',
      'tables',
      'run_cases',
      'executions',
      'defects',
      'public_reports',
      'files',
      'suites',
      'imports',
      'comments',
    ]
    for (const kind of kinds) {
      const res = await lead.post(`${P()}/bulk/${kind}/delete`, {
        ids: ['999999999'],
        dry_run: true,
        options: options[kind],
      })
      expect([kind, res.status, res.json.skipped]).toEqual([
        kind,
        200,
        [{ id: '999999999', code: '', reason: 'NOT_FOUND' }],
      ])
    }
    const boss = await createUser(h.pool, { name: 'Admin Sapu' })
    await addMember(h.pool, project.id, boss.id, 'ADMIN')
    const admin = new Client(h)
    await admin.login(boss.email)
    const members = await admin.post(`${P()}/bulk/members/delete`, {
      ids: ['999999999'],
      dry_run: true,
    })
    expect(members.json.skipped[0].reason).toBe('NOT_FOUND')
    const owner = await createUser(h.pool, { name: 'Pemilik Sapu', superAdmin: true })
    const site = new Client(h)
    await site.login(owner.email)
    for (const kind of ['projects', 'users']) {
      const res = await site.post(`/admin/bulk/${kind}/delete`, {
        ids: ['999999999'],
        dry_run: true,
        options: { confirm_count: 1 },
      })
      expect([kind, res.status, res.json.skipped[0]?.reason]).toEqual([kind, 200, 'NOT_FOUND'])
    }
  })

  it('deletes a UAT, keeping its results in Tanpa UAT, and its participants and groups', async () => {
    const fase = await phase('UATH-1')
    const ids = await features('UATH')
    await lead.post(`${P()}/phases/${fase}/features`, { module_ids: [ids.UATH] })
    const uat = (
      await lead.post(`${P()}/uats`, { cycle_id: fase, name: 'UAT Hapus', module_ids: [ids.UATH] })
    ).json.id as string
    const people = (
      await lead.post(`${P()}/uats/${uat}/participants`, { people: [{ name: 'Ibu Tini' }] })
    ).json as { id: string }[]
    const gone = await lead.post(`${P()}/bulk/participants/delete`, {
      ids: people.map((p) => p.id),
      options: { uat_id: uat },
    })
    expect(gone.json.outcomes).toEqual({ DELETED: 1 })
    const removed = await lead.post(`${P()}/bulk/uats/delete`, { ids: [uat] })
    expect(removed.json.outcomes).toEqual({ DELETED: 1 })
    expect((await lead.get(`${P()}/uats/${uat}`)).status).toBe(404)
  })
})
