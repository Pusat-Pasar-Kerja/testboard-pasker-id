import type { RowDataPacket } from 'mysql2'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Short links for everything that is shared (ADR 0026) and deleting a UAT, whose results move
 * to "Tanpa UAT" on their scenarios (owner's choice, 2 Dec 2026).
 */
const h = createHarness()
afterAll(() => h.pool.end())

const SHORT = /^(?=[A-HJ-KM-NP-Z]*[2-9])[A-HJ-KM-NP-Z2-9]{4}$/
const hour = 3_600_000

let project: { id: string; code: string }
let lead: Client
let user: Client
let visitor: Client
let cycleId: string
let moduleId: string
const caseIds: string[] = []
const P = () => `/projects/${project.code}`

async function newUat(name: string) {
  const uat = await lead.post(`${P()}/uats`, { cycle_id: cycleId, name, module_ids: [moduleId] })
  expect(uat.status).toBe(201)
  const id = uat.json.id as string
  await lead.post(`${P()}/runs/${id}/status`, { status_code: 'ACTIVE' })
  const runCases = (await lead.get(`${P()}/runs/${id}`)).json.run_cases as {
    run_case_id: string
    test_case_id: string
  }[]
  const runCaseOf = (caseId: string) =>
    runCases.find((rc) => rc.test_case_id === caseId)?.run_case_id as string
  return { id, runCaseOf }
}

async function newGroup(uatId: string, name: string, members: string[] = []) {
  const res = await lead.post(`${P()}/uats/${uatId}/groups`, {
    name,
    module_ids: [moduleId],
    members: members.map((member) => ({ name: member })),
    valid_from: new Date(Date.now() - hour).toISOString(),
    valid_until: new Date(Date.now() + 24 * hour).toISOString(),
  })
  expect(res.status).toBe(201)
  return res.json as { id: string; access_code: string }
}

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  const pengguna = await createUser(h.pool, { name: 'Pengguna Biasa' })
  await addMember(h.pool, project.id, pengguna.id, 'TESTER')
  user = new Client(h)
  await user.login(pengguna.email)
  visitor = new Client(h)

  cycleId = (
    await lead.post(`${P()}/cycles`, {
      cycle_code: 'FASE-T',
      title: 'Fase Tautan',
      status_code: 'ACTIVE',
    })
  ).json.id
  moduleId = (await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' })).json
    .id
  for (const title of ['Simpan loker', 'Hapus loker']) {
    const created = await lead.post(`${P()}/test-cases`, {
      module_code: 'LOKER',
      cycle_id: cycleId,
      title,
      expected_result: 'Berhasil',
      case_status: 'READY',
    })
    caseIds.push(created.json.id)
  }
})

describe('short link of the public problem list', () => {
  it('opens the list only while it is public', async () => {
    const made = await lead.post(`${P()}/bug-reporting/share`, {})
    expect(made.status).toBe(200)
    expect(made.json.code).toMatch(SHORT)
    expect((await lead.get(`${P()}/bug-reporting/share`)).json.code).toBe(made.json.code)
    expect((await user.post(`${P()}/bug-reporting/share`, {})).status).toBe(403)

    const closed = await visitor.get(`/public/s/${made.json.code}/target`)
    expect(closed.status).toBe(404)
    expect(closed.json.error.details[0].message).toBe('NOT_PUBLIC')

    const opened = await lead.put(`${P()}/bug-reporting`, {
      is_public: true,
      public_fields: [],
      public_intro: null,
      accept_reports: false,
    })
    expect(opened.status).toBe(200)
    expect((await visitor.get(`/public/s/${made.json.code.toLowerCase()}/target`)).json).toEqual({
      kind: 'BUGS',
      path: `publik/masalah/${project.code}`,
    })
    const page = await visitor.raw(`/public/s/${made.json.code}?base=/testboard/`)
    expect(page.status).toBe(200)
    expect(page.bytes.toString('utf8')).toContain(
      '<meta property="og:title" content="Laporan Masalah',
    )
    expect(page.bytes.toString('utf8')).toContain(
      `content="0;url=/testboard/publik/masalah/${project.code}"`,
    )
  })
})

describe('short link of a table card', () => {
  it('works only for the card code it was printed with', async () => {
    const uat = await newUat('UAT Kartu')
    const group = await newGroup(uat.id, 'Meja Kartu')
    const links = await lead.post(`${P()}/uats/${uat.id}/groups/links`, {})
    expect(links.status).toBe(200)
    const first = links.json.find((l: { table_id: string }) => l.table_id === group.id).code
    expect(first).toMatch(SHORT)
    expect((await visitor.get(`/public/s/${first}/target`)).json).toEqual({
      kind: 'TABLE',
      path: `meja#${group.access_code}`,
    })
    // Asking again gives the same link: the printed card keeps working.
    const again = await lead.post(`${P()}/uats/${uat.id}/groups/links`, {})
    expect(again.json.find((l: { table_id: string }) => l.table_id === group.id).code).toBe(first)

    // A new card code: the old card stops, the new card has its own link.
    const renewed = await lead.patch(`${P()}/uats/${uat.id}/groups/${group.id}`, {
      regenerate_code: true,
    })
    expect(renewed.status).toBe(200)
    const old = await visitor.get(`/public/s/${first}/target`)
    expect(old.status).toBe(404)
    expect(old.json.error.details[0].message).toBe('CARD_INVALID')
    const fresh = (await lead.post(`${P()}/uats/${uat.id}/groups/links`, {})).json.find(
      (l: { table_id: string }) => l.table_id === group.id,
    ).code
    expect(fresh).not.toBe(first)
    expect((await visitor.get(`/public/s/${fresh}/target`)).json.path).toBe(
      `meja#${renewed.json.access_code}`,
    )

    // A blocked card stops too.
    await lead.patch(`${P()}/uats/${uat.id}/groups/${group.id}`, { revoked: true })
    expect((await visitor.get(`/public/s/${fresh}/target`)).json.error.details[0].message).toBe(
      'CARD_INVALID',
    )
  })
})

describe('secret links', () => {
  it('are ten characters and may be typed in lower case', async () => {
    const sa = await createUser(h.pool, { superAdmin: true, name: 'Admin Situs' })
    const admin = new Client(h)
    await admin.login(sa.email)
    const person = await createUser(h.pool, { name: 'Lupa Sandi' })
    const issued = await admin.post(`/admin/users/${person.id}/reset-link`, {})
    expect(issued.status).toBe(201)
    expect(issued.json.token).toMatch(/^[A-HJ-KM-NP-Z2-9]{10}$/)
    const done = await visitor.post('/auth/reset-password', {
      token: issued.json.token.toLowerCase(),
      new_password: 'Sandi-Baru-Aman-2026',
    })
    expect(done.status).toBe(204)
  })
})

describe('deleting a UAT', () => {
  it('moves its results to "Tanpa UAT", keeps problems, and stops its cards and links', async () => {
    const [caseA, caseB] = caseIds as [string, string]
    // Scenario A already has a result without a UAT: the moved ones are numbered after it.
    const routine = (await lead.post(`${P()}/test-cases/${caseA}/routine`, {})).json
    expect(
      (
        await lead.post(`${P()}/run-cases/${routine.run_case_id}/executions`, {
          result_status: 'PASSED',
        })
      ).status,
    ).toBe(201)

    const uat = await newUat('UAT Hapus')
    for (const [caseId, status] of [
      [caseA, 'FAILED'],
      [caseA, 'PASSED'],
      [caseB, 'PASSED'],
    ] as const) {
      const saved = await lead.post(`${P()}/run-cases/${uat.runCaseOf(caseId)}/executions`, {
        result_status: status,
        actual_result: status === 'FAILED' ? 'Tombol diam saja' : undefined,
        evidence: status === 'FAILED' ? [await lead.proof(project.code)] : undefined,
      })
      expect(saved.status).toBe(201)
    }
    // A group that answered keeps its account (it names who tested); an unused one goes.
    const used = await newGroup(uat.id, 'Meja Pakai', ['Bu Sri'])
    const unused = await newGroup(uat.id, 'Meja Kosong')
    const table = new Client(h)
    const joined = await table.post('/workshop/join', { code: used.access_code })
    expect(joined.status).toBe(200)
    for (const member of joined.json.table.members as { id: string; needs_email: boolean }[]) {
      if (member.needs_email) {
        await table.put(`/workshop/members/${member.id}/contact`, {
          email: 'sri@contoh.invalid',
          consent: true,
        })
      }
    }
    const answer = await table.post(`/workshop/cases/${uat.runCaseOf(caseB)}/result`, {
      result_status: 'PASSED',
      tester_name: 'Bu Sri',
      client_id: 'hapus001',
    })
    expect(answer.status).toBe(201)
    await lead.post(`${P()}/uats/${uat.id}/share`, {})
    await lead.post(`${P()}/uats/${uat.id}/groups/links`, {})

    expect((await user.delete(`${P()}/uats/${uat.id}`)).status).toBe(403)
    const deleted = await lead.delete(`${P()}/uats/${uat.id}`)
    expect(deleted.status).toBe(200)
    expect(deleted.json).toEqual({ moved_results: 4, moved_scenarios: 2 })
    expect((await lead.get(`${P()}/uats/${uat.id}`)).status).toBe(404)

    const resultsOf = async (caseId: string) =>
      (await lead.get(`${P()}/test-cases/${caseId}`)).json.results as {
        run_kind: string
        attempt_number: number
        result_status: string
      }[]
    const a = await resultsOf(caseA)
    expect(a.every((r) => r.run_kind === 'ROUTINE')).toBe(true)
    expect(a.map((r) => r.attempt_number).sort()).toEqual([1, 2, 3])
    const b = await resultsOf(caseB)
    expect(b.every((r) => r.run_kind === 'ROUTINE')).toBe(true)
    expect(b.map((r) => r.attempt_number).sort()).toEqual([1, 2])

    const [groups] = await h.pool.query<RowDataPacket[]>(
      'SELECT id, run_id, revoked_at FROM workshop_tables WHERE id IN (?, ?)',
      [used.id, unused.id],
    )
    expect(groups).toHaveLength(1)
    expect(String(groups[0]?.id)).toBe(used.id)
    expect(groups[0]?.run_id).toBeNull()
    expect(groups[0]?.revoked_at).not.toBeNull()
    expect(
      (await new Client(h).post('/workshop/join', { code: used.access_code })).status,
    ).not.toBe(200)
    const [links] = await h.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS n FROM short_links
        WHERE (kind = 'UAT' AND target_id = ?) OR (kind = 'TABLE' AND target_id IN (?, ?))`,
      [uat.id, used.id, unused.id],
    )
    expect(Number(links[0]?.n)).toBe(0)
    const [audit] = await h.pool.query<RowDataPacket[]>(
      "SELECT new_values_json FROM audit_logs WHERE entity_type = 'test_run' AND entity_id = ? AND action_code = 'DELETE'",
      [uat.id],
    )
    expect(audit).toHaveLength(1)
  })
})
