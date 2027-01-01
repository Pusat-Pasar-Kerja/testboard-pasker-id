import { buildXlsx } from '@testboard/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * A "Terapkan" that takes longer than the server waits goes on in the background (v1.12.1): the
 * answer is 202 with a job, which the person who started it asks for until it is done. The
 * harness waits 0 ms, so every import here takes that path.
 */
const h = createHarness({ importWaitMs: 0 })
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let colleague: Client
const P = () => `/projects/${project.code}`

const sheet = (rows: string[][]) => ({
  name: 'masalah.xlsx',
  data: Buffer.from(buildXlsx([{ name: 'Masalah', header: rows[0] ?? [], rows: rows.slice(1) }])),
})

/** Asks for the job until it is no longer running. */
async function untilEnded(client: Client, path: string) {
  for (let i = 0; i < 400; i += 1) {
    const res = await client.get(path)
    if (res.status !== 200 || res.json.state !== 'RUNNING') return res
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('the import did not end')
}

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  const second = await createUser(h.pool, { name: 'Dodi Pengelola' })
  await addMember(h.pool, project.id, second.id, 'QA_LEAD')
  colleague = new Client(h)
  await colleague.login(second.email)
})

describe('a long "Terapkan"', () => {
  it('answers with a job, finishes in the background and tells how far it is', async () => {
    const shown = await lead.upload(`${P()}/transfer/import/bugs/preview`, [
      sheet([
        ['Kode masalah', 'Judul', 'Status'],
        ['LATAR-001', 'Tombol simpan tidak bekerja', 'Baru Dilaporkan'],
        ['LATAR-002', 'Foto bukti tidak tampil', 'Selesai'],
      ]),
    ])
    expect(shown.json.counts.CREATE).toBe(2)

    const started = await lead.post(`${P()}/transfer/import/bugs/apply`, {
      token: shown.json.token,
      options: {},
    })
    expect(started.status).toBe(202)
    expect(started.json).toMatchObject({ state: 'RUNNING' })
    const path = `${P()}/transfer/import/jobs/${started.json.job}`

    // Only the person who started it can follow it.
    expect((await colleague.get(path)).status).toBe(404)

    const ended = await untilEnded(lead, path)
    expect(ended.status).toBe(200)
    expect(ended.json).toMatchObject({
      state: 'DONE',
      done: 2,
      total: 2,
      outcome: { kind: 'bugs', counts: { CREATE: 2, ERROR: 0 } },
    })
    const list = (await lead.get(`${P()}/defects?page_size=100`)).json.data as {
      title: string
    }[]
    expect(list.map((d) => d.title).sort()).toEqual([
      'Foto bukti tidak tampil',
      'Tombol simpan tidak bekerja',
    ])

    // The checked upload is used once, in the background too.
    const again = await lead.post(`${P()}/transfer/import/bugs/apply`, {
      token: shown.json.token,
      options: {},
    })
    expect(again.status).toBe(409)
  })

  it('knows no job it did not start', async () => {
    expect((await lead.get(`${P()}/transfer/import/jobs/tidak-ada`)).status).toBe(404)
  })
})
