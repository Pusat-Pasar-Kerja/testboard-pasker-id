import { buildXlsx } from '@testboard/shared'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { select } from '../src/db/tx.js'
import { uiPng, zip } from './support/fixtures.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * The same ZIP checked again adds no second copy of its pictures, and a new picture on an
 * otherwise unchanged row still reaches its item (v1.12.1). Files are told apart by the
 * SHA-256 of their bytes, so a renamed copy is the same picture.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let first: Buffer
let second: Buffer
const P = () => `/projects/${project.code}`

const sheet = (name: string, rows: string[][]) =>
  Buffer.from(buildXlsx([{ name, header: rows[0] ?? [], rows: rows.slice(1) }]))

/** Preview of a ZIP, then "Terapkan" when asked. */
async function preview(kind: string, files: { name: string; data: Buffer }[], query = '') {
  const shown = await lead.upload(`${P()}/transfer/import/${kind}/preview${query}`, [
    { name: `${kind}.zip`, data: zip(files) },
  ])
  expect(shown.status, `${kind} preview`).toBe(200)
  return shown.json as {
    token: string
    counts: Record<string, number>
    files: { linked: number; uploaded: number; missing: number }
  }
}
async function apply(kind: string, token: string, options: Record<string, string> = {}) {
  const res = await lead.post(`${P()}/transfer/import/${kind}/apply`, { token, options })
  expect(res.status, `${kind} apply`).toBe(200)
  await h.files.idle()
  return res.json as { files: { uploaded: number } }
}
const count = async (sql: string, code: string) =>
  Number((await select<{ n: number }>(h.pool, sql, [project.id, code]))[0]?.n ?? 0)

beforeAll(async () => {
  project = await createProject(h.pool)
  const admin = await createUser(h.pool, { name: 'Rina Pengelola' })
  await addMember(h.pool, project.id, admin.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(admin.email)
  first = await uiPng()
  second = await sharp({
    create: { width: 640, height: 400, channels: 3, background: '#1f6feb' },
  })
    .png()
    .toBuffer()
})

describe('pictures from a ZIP checked again', () => {
  it('adds problem pictures once, and only the new ones later', async () => {
    const files = (cell: string, extra: { name: string; data: Buffer }[] = []) => [
      {
        name: 'masalah.xlsx',
        data: sheet('Masalah', [
          ['Kode masalah', 'Judul', 'Status', 'Berkas lampiran'],
          ['ULANG-001', 'Tombol kirim tidak bekerja', 'Baru Dilaporkan', cell],
        ]),
      },
      { name: 'lampiran/a.png', data: first },
      ...extra,
    ]
    const onProblem = () =>
      count(
        `SELECT COUNT(*) AS n FROM defect_files l JOIN defects d ON d.id = l.defect_id
          WHERE d.project_id = ? AND d.bug_code = ?`,
        'ULANG-001',
      )

    const made = await preview('bugs', files('lampiran/a.png'))
    expect(made.counts).toMatchObject({ CREATE: 1, ERROR: 0 })
    expect(made.files.uploaded).toBe(1)
    expect((await apply('bugs', made.token)).files.uploaded).toBe(1)
    expect(await onProblem()).toBe(1)

    // The same ZIP again: nothing to add.
    const again = await preview('bugs', files('lampiran/a.png'))
    expect(again.counts).toMatchObject({ CREATE: 0, UPDATE: 0, UNCHANGED: 1 })
    expect(again.files.uploaded).toBe(0)

    // A new picture, next to the old one and a renamed copy of the new one: only it is added.
    const more = await preview(
      'bugs',
      files('lampiran/a.png\nlampiran/b.png\nlampiran/salinan-b.png', [
        { name: 'lampiran/b.png', data: second },
        { name: 'lampiran/salinan-b.png', data: second },
      ]),
    )
    expect(more.counts).toMatchObject({ UPDATE: 1, UNCHANGED: 0 })
    expect(more.files.uploaded).toBe(1)
    expect((await apply('bugs', more.token)).files.uploaded).toBe(1)
    expect(await onProblem()).toBe(2)
  })

  it('adds a new reference picture to an unchanged scenario, and never twice', async () => {
    const files = (cell: string, extra: { name: string; data: Buffer }[] = []) => [
      {
        name: 'skenario.xlsx',
        data: sheet('Skenario', [
          ['Kode skenario', 'Kode fitur', 'Judul', 'Hasil yang diharapkan', 'Berkas dokumen acuan'],
          ['UAT-ULANG-001', 'AUTH', 'Masuk dengan akun baru', 'Beranda terbuka', cell],
        ]),
      },
      { name: 'acuan/a.png', data: first },
      ...extra,
    ]
    const onScenario = () =>
      count(
        `SELECT COUNT(*) AS n FROM test_case_files l JOIN test_cases t ON t.id = l.test_case_id
          WHERE t.project_id = ? AND t.case_code = ?`,
        'UAT-ULANG-001',
      )

    const made = await preview('scenarios', files('acuan/a.png'), '?cycle=none')
    expect(made.counts).toMatchObject({ CREATE: 1, ERROR: 0 })
    await apply('scenarios', made.token, { cycle: 'none' })
    expect(await onScenario()).toBe(1)

    const again = await preview('scenarios', files('acuan/a.png'), '?cycle=none')
    expect(again.counts).toMatchObject({ UPDATE: 0, UNCHANGED: 1 })
    expect(again.files.uploaded).toBe(0)

    // Only the picture is new: the row is updated and the picture really arrives.
    const more = await preview(
      'scenarios',
      files('acuan/a.png\nacuan/b.png', [{ name: 'acuan/b.png', data: second }]),
      '?cycle=none',
    )
    expect(more.counts).toMatchObject({ UPDATE: 1, UNCHANGED: 0 })
    expect(more.files.uploaded).toBe(1)
    expect((await apply('scenarios', more.token, { cycle: 'none' })).files.uploaded).toBe(1)
    expect(await onScenario()).toBe(2)
  })
})
