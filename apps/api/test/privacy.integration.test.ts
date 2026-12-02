import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execute } from '../src/db/tx.js'
import {
  addMember,
  Client,
  createHarness,
  createProject,
  createUser,
  unique,
} from './support/harness.js'

/**
 * "Data pribadi" (ADR 0023): a Super Admin sees what is kept about one e-mail and erases it on
 * request. The work stays; the person can no longer be recognised.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let owner: Client
let lead: Client
let project: { id: string; code: string }
let person: { id: string; email: string }
const outsider = `warga-${unique('w').toLowerCase()}@contoh.invalid`
const P = () => `/projects/${project.code}`

beforeAll(async () => {
  project = await createProject(h.pool)
  const superAdmin = await createUser(h.pool, { name: 'Pemilik', superAdmin: true })
  owner = new Client(h)
  await owner.login(superAdmin.email)
  const admin = await createUser(h.pool, { name: 'Admin Situs', siteAdmin: true })
  lead = new Client(h)
  await lead.login(admin.email)
  person = await createUser(h.pool, { name: 'Budi Penguji' })
  await addMember(h.pool, project.id, person.id, 'TESTER')

  await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' })
  const scenario = await lead.post(`${P()}/test-cases`, {
    module_code: 'LOKER',
    title: 'Simpan loker',
    expected_result: 'Tersimpan',
    case_status: 'READY',
  })
  const target = await lead.post(`${P()}/test-cases/${scenario.json.id}/routine`, {})
  await lead.post(`${P()}/run-cases/${target.json.run_case_id}/executions`, {
    result_status: 'PASSED',
    reporter_name: 'Warga Penguji',
    reporter_email: outsider,
  })
  const bug = await lead.post(`${P()}/defects`, {
    title: 'Tombol diam',
    severity_code: 'MEDIUM',
    priority_code: 'MEDIUM',
    evidence: [await lead.proof(project.code)],
  })
  await execute(
    h.pool,
    'UPDATE defects SET reporter_contact = ?, legacy_reporter_name = ? WHERE id = ?',
    [outsider.toUpperCase(), 'Warga Penguji', bug.json.id],
  )
  await execute(
    h.pool,
    'INSERT INTO workshop_table_members (display_name, contact_email, sort_order) VALUES (?, ?, 0)',
    ['Warga Penguji', outsider],
  )
  // An activity log entry that names the e-mail (e.g. a participant added with it).
  await execute(
    h.pool,
    `INSERT INTO audit_logs (project_id, actor_id, entity_type, entity_id, action_code, new_values_json)
     VALUES (?, NULL, 'workshop_table', 0, 'UPDATE', ?)`,
    [project.id, JSON.stringify({ member_email: outsider })],
  )
})

describe('personal data', () => {
  it('is for the Super Admin only, and leaves the Admin project list alone', async () => {
    expect((await lead.get(`/admin/privacy?email=${outsider}`)).status).toBe(403)
    expect((await lead.get('/admin/projects')).status).toBe(200)
  })

  it('shows what is kept about an e-mail', async () => {
    const report = await owner.get(`/admin/privacy?email=${encodeURIComponent(outsider)}`)
    expect(report.status).toBe(200)
    expect(report.json).toMatchObject({
      email: outsider,
      account: null,
      counts: { results: 1, table_contacts: 1, bug_contacts: 1 },
    })
    expect(report.json.counts.activity_mentions).toBe(1)
  })

  it('erases it after an explicit confirmation, keeping the work', async () => {
    const unconfirmed = await owner.post('/admin/privacy/erase', { email: outsider })
    expect(unconfirmed.status).toBe(422)
    const erased = await owner.post('/admin/privacy/erase', { email: outsider, confirm: true })
    expect(erased.status).toBe(200)
    expect(erased.json).toMatchObject({
      email_masked: `w***@contoh.invalid`,
      account: 'NONE',
      counts: { results: 1, table_contacts: 1, bug_contacts: 1, activity_mentions: 1 },
    })
    // The log keeps the entry, with the address masked.
    const [logged] = (await h.pool.query(
      "SELECT new_values_json FROM audit_logs WHERE entity_type = 'workshop_table' AND project_id = ?",
      [project.id],
    )) as unknown as [{ new_values_json: unknown }[]]
    expect(JSON.stringify(logged[0]?.new_values_json)).toContain('w***@contoh.invalid')
    const again = await owner.get(`/admin/privacy?email=${encodeURIComponent(outsider)}`)
    expect(again.json.counts).toEqual({
      results: 0,
      table_contacts: 0,
      bug_contacts: 0,
      recovery_requests: 0,
      login_records: 0,
      activity_mentions: 0,
    })
    const cases = await lead.get(`${P()}/test-cases?page_size=10`)
    const detail = await lead.get(`${P()}/test-cases/${cases.json.data[0].id}`)
    expect(detail.json.results[0]).toMatchObject({
      result_status: 'PASSED',
      reporter: { name: 'Data dihapus', email: null },
    })
  })

  it('anonymises an account: it can no longer sign in, its work stays', async () => {
    const before = new Client(h)
    await before.login(person.email)
    const erased = await owner.post('/admin/privacy/erase', { email: person.email, confirm: true })
    expect(erased.json.account).toBe('ANONYMISED')
    expect((await before.get('/auth/me')).status).toBe(401)
    await expect(new Client(h).login(person.email)).rejects.toThrow()
    const users = await owner.get('/admin/users?q=Akun%20dihapus')
    expect(users.json[0]).toMatchObject({ display_name: 'Akun dihapus', is_active: false })
    // The Super Admin's own account is never erased here.
    const self = await owner.post('/admin/privacy/erase', {
      email: (await owner.get('/auth/me')).json.email,
      confirm: true,
    })
    expect(self.status).toBe(409)
  })
})
