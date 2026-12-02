import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pdf, uiPng } from './support/fixtures.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Evidence is required (owner's choice, 2 Dec 2026): every problem report and every "Tidak
 * Sesuai" result carries at least one photo or file. The public and table participants may send
 * photos and documents; files from the public form are bound to the form that sent them.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let runCaseId: string
const P = () => `/projects/${project.code}`
const required = { field: 'evidence', message: 'EVIDENCE_REQUIRED' }

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' })
  const created = await lead.post(`${P()}/test-cases`, {
    module_code: 'LOKER',
    title: 'Simpan loker',
    expected_result: 'Tersimpan',
    case_status: 'READY',
  })
  runCaseId = (await lead.post(`${P()}/test-cases/${created.json.id}/routine`, {})).json.run_case_id
})

describe('the team', () => {
  it('records a "Tidak Sesuai" result only with a photo or file', async () => {
    const url = `${P()}/run-cases/${runCaseId}/executions`
    const bare = await lead.post(url, { result_status: 'FAILED', actual_result: 'Tombol diam' })
    expect(bare.status).toBe(422)
    expect(bare.json.error.details).toEqual([expect.objectContaining(required)])
    const proven = await lead.post(url, {
      result_status: 'FAILED',
      actual_result: 'Tombol diam',
      evidence: [await lead.proof(project.code)],
    })
    expect(proven.status).toBe(201)
    // Other results stay as they were.
    expect((await lead.post(url, { result_status: 'PASSED' })).status).toBe(201)
  })

  it('reports a problem only with a photo or file', async () => {
    const bare = await lead.post(`${P()}/defects`, { title: 'Tombol simpan diam' })
    expect(bare.status).toBe(422)
    expect(bare.json.error.details).toEqual([expect.objectContaining(required)])
    const proven = await lead.post(`${P()}/defects`, {
      title: 'Tombol simpan diam',
      evidence: [await lead.proof(project.code)],
    })
    expect(proven.status).toBe(201)
    expect(proven.json.files).toHaveLength(1)
  })
})

describe('the public report form', () => {
  const visitor = new Client(h)
  const R = () => `/public/projects/${project.code}`
  const report = {
    title: 'Tombol daftar tidak bisa diklik',
    description: 'Di halaman daftar akun, tombolnya diam saja.',
    consent: true,
  }

  beforeAll(async () => {
    await lead.put(`${P()}/bug-reporting`, {
      is_public: true,
      public_fields: [],
      public_intro: null,
      accept_reports: true,
    })
  })

  it('takes photos and documents, each with a proof, but no other files', async () => {
    const sent = await visitor.upload(`${R()}/report-files`, [
      { name: 'layar.png', data: await uiPng() },
      { name: 'surat.pdf', data: pdf() },
      { name: 'catatan.txt', data: 'teks biasa' },
    ])
    expect(sent.status).toBe(202)
    expect(sent.json.files).toHaveLength(2)
    expect(sent.json.rejected).toEqual([
      { original_filename: 'catatan.txt', failure_reason: 'TYPE_NOT_ALLOWED' },
    ])
    await h.files.idle()
    const [photo] = sent.json.files as { file_id: string; claim: string }[]
    // The status is only told with the proof.
    expect((await visitor.get(`${R()}/report-files/${photo!.file_id}/status`)).status).toBe(404)
    expect(
      (
        await visitor.get(
          `${R()}/report-files/${photo!.file_id}/status?claim=${encodeURIComponent(photo!.claim)}`,
        )
      ).json,
    ).toEqual({ processing_status: 'READY', scan_status: 'CLEAN' })
  })

  it('needs at least one file, and only the files this form sent', async () => {
    const bare = await visitor.post(`${R()}/reports`, report)
    expect(bare.status).toBe(422)
    expect(bare.json.error.details[0]).toMatchObject({ field: 'files' })

    // A team member's file cannot be attached by its number.
    const theirs = await lead.proof(project.code)
    const forged = await visitor.post(`${R()}/reports`, {
      ...report,
      files: [{ file_id: theirs.file_id, claim: 'x'.repeat(43) }],
    })
    expect(forged.status).toBe(422)

    const sent = await visitor.upload(`${R()}/report-files`, [
      { name: 'layar.png', data: await uiPng() },
    ])
    await h.files.idle()
    const [file] = sent.json.files as { file_id: string; claim: string }[]
    const ok = await visitor.post(`${R()}/reports`, { ...report, files: [file] })
    expect(ok.status).toBe(201)
    const waiting = (await lead.get(`${P()}/bug-reporting/reports`)).json as { id: string }[]
    const detail = await lead.get(`${P()}/defects/${waiting[0]!.id}`)
    expect(detail.json.files.map((f: { id: string }) => f.id)).toEqual([file!.file_id])
  })

  it('takes no files while the form is switched off', async () => {
    await lead.put(`${P()}/bug-reporting`, {
      is_public: true,
      public_fields: [],
      public_intro: null,
      accept_reports: false,
    })
    const closed = await visitor.upload(`${R()}/report-files`, [
      { name: 'layar.png', data: await uiPng() },
    ])
    expect(closed.status).toBe(404)
  })
})
