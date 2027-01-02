import { buildXlsx, readTransferSheet, RESULT_COLUMNS, SCENARIO_COLUMNS } from '@testboard/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readZipEntries, extractZipEntry } from '../src/files/zip.js'
import { readWorkbook } from '../src/imports/xlsx.js'
import { uiPng, zip } from './support/fixtures.js'
import {
  addMember,
  Client,
  createHarness,
  createProject,
  createUser,
  unique,
} from './support/harness.js'

/**
 * Download and import in TestBoard's own files (ADR 0022): every page's data as Excel (and a
 * ZIP with its files), read back with a preview first, updated by code, files linked again
 * from their TestBoard link.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let user: Client
let fase: string
const P = () => `/projects/${project.code}`
const BASE = 'https://contoh.invalid/testboard/'

const sheetsOf = (bytes: Buffer) => readWorkbook(bytes).sheets
const xlsx = (rows: string[][], name = 'Skenario') =>
  Buffer.from(buildXlsx([{ name, header: rows[0] ?? [], rows: rows.slice(1) }]))

async function preview(kind: string, file: { name: string; data: Buffer }, query = '') {
  return lead.upload(`${P()}/transfer/import/${kind}/preview${query}`, [file])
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

  fase = (
    await lead.post(`${P()}/cycles`, {
      cycle_code: 'FASE-X',
      title: 'Fase X',
      status_code: 'ACTIVE',
    })
  ).json.id
  await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' })
  for (const title of ['Simpan loker', 'Hapus loker']) {
    const created = await lead.post(`${P()}/test-cases`, {
      module_code: 'LOKER',
      cycle_id: fase,
      title,
      test_steps_text: '1. Buka form\n2. Simpan',
      expected_result: 'Tersimpan',
      case_status: 'READY',
    })
    expect(created.status).toBe(201)
  }
})

describe('downloads', () => {
  it('gives the scenarios of a Fase as Excel, in the reader language, read back the same', async () => {
    const res = await lead.raw(
      `${P()}/transfer/export/scenarios?cycle=${fase}&locale=id&link_base=${encodeURIComponent(BASE)}`,
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('spreadsheetml')
    expect(res.headers.get('content-disposition')).toMatch(/testboard-.*-skenario-.*\.xlsx/)
    const [sheet, about] = sheetsOf(res.bytes)
    expect(sheet?.name).toBe('Skenario')
    expect(sheet?.rows[0]).toContain('Kode skenario')
    expect(about?.rows.some((r) => r.join(' ').includes('data pribadi'))).toBe(true)
    const read = readTransferSheet(SCENARIO_COLUMNS, sheet?.rows ?? [])
    // In code order: UAT-LOKER-001, UAT-LOKER-002.
    expect(read?.rows.map((r) => r.values.title)).toEqual(['Simpan loker', 'Hapus loker'])
    expect(read?.rows[0]?.values).toMatchObject({ phase: 'Fase X', module_code: 'LOKER' })
  })

  it('is for the people who manage the project, and is written in the activity log', async () => {
    expect((await user.raw(`${P()}/transfer/export/scenarios`)).status).toBe(403)
    const log = await lead.get(`${P()}/audit-logs?entity_type=project`)
    expect(JSON.stringify(log.json)).toContain('EXPORT')
  })
})

describe('scenarios', () => {
  it('updates by code and adds new ones after a preview', async () => {
    const res = await lead.raw(`${P()}/transfer/export/scenarios?cycle=${fase}`)
    const rows = sheetsOf(res.bytes)[0]!.rows
    const titleCol = rows[0]!.indexOf('Judul')
    const codeCol = rows[0]!.indexOf('Kode skenario')
    const edited = rows.map((r, i) =>
      i > 0 && r[titleCol] === 'Simpan loker'
        ? r.map((c, j) => (j === titleCol ? 'Simpan loker baru' : c))
        : r,
    )
    const fresh = rows[0]!.map((h) =>
      h === 'Judul'
        ? 'Cari loker'
        : h === 'Kode fitur'
          ? 'CARI'
          : h === 'Nama fitur'
            ? 'Pencarian'
            : h === 'Hasil yang diharapkan'
              ? 'Hasil muncul'
              : h === 'Prioritas'
                ? 'Penting'
                : '',
    )
    const file = { name: 'skenario.xlsx', data: xlsx([...edited, fresh]) }
    // CARI is not recorded in Pengembangan yet: its row waits, and no Fitur is made (ADR 0030).
    const held = await preview('scenarios', file, `?cycle=${fase}`)
    expect(held.status).toBe(200)
    expect(held.json.counts).toMatchObject({ CREATE: 0, UPDATE: 1, UNCHANGED: 1, SKIP: 1 })
    expect(held.json.held_features).toEqual([{ module_code: 'CARI', name: 'Pencarian', rows: 1 }])
    expect(
      held.json.rows.find((r: { label: string }) => r.label === 'Cari loker').messages,
    ).toEqual([{ level: 'warning', code: 'FEATURE_NOT_RECORDED', value: 'CARI' }])
    const recorded = await lead.post(`${P()}/development/features`, {
      features: [{ module_code: 'CARI', name: 'Pencarian' }],
    })
    expect(recorded.status).toBe(201)

    // Checked again, the row goes in with the rest.
    const shown = await preview('scenarios', file, `?cycle=${fase}`)
    expect(shown.status).toBe(200)
    expect(shown.json.counts).toMatchObject({ CREATE: 1, UPDATE: 1, UNCHANGED: 1, ERROR: 0 })
    expect(shown.json.held_features).toEqual([])
    // Nothing is written by the preview.
    const before = await lead.get(`${P()}/test-cases?page_size=100`)
    expect(before.json.total).toBe(2)

    const applied = await lead.post(`${P()}/transfer/import/scenarios/apply`, {
      token: shown.json.token,
      options: { cycle: fase },
    })
    expect(applied.status).toBe(200)
    expect(applied.json.counts).toMatchObject({ CREATE: 1, UPDATE: 1, UNCHANGED: 1 })
    const after = await lead.get(`${P()}/test-cases?page_size=100`)
    const titles = after.json.data.map((c: { title: string }) => c.title).sort()
    expect(titles).toEqual(['Cari loker', 'Hapus loker', 'Simpan loker baru'])
    const added = after.json.data.find((c: { title: string }) => c.title === 'Cari loker')
    expect(added).toMatchObject({
      priority_code: 'SHOULD_HAVE',
      cycle: { id: fase },
      module: { module_code: 'CARI', name: 'Pencarian' },
    })
    const renamed = after.json.data.find((c: { title: string }) => c.title === 'Simpan loker baru')
    const detail = await lead.get(`${P()}/test-cases/${renamed.id}`)
    expect(detail.json.current_version).toBe(2)
    expect(detail.json.revisions[0].change_reason).toBe('Diimpor dari skenario.xlsx')
    expect(rows.slice(1).every((r) => r[codeCol])).toBe(true)

    // The same upload cannot be applied twice.
    const again = await lead.post(`${P()}/transfer/import/scenarios/apply`, {
      token: shown.json.token,
      options: { cycle: fase },
    })
    expect(again.status).toBe(409)
  })

  it('says plainly when a file is not one of its own', async () => {
    const shown = await preview('scenarios', {
      name: 'lain.xlsx',
      data: xlsx(
        [
          ['Nama', 'Alamat'],
          ['Budi', 'Jakarta'],
        ],
        'Data',
      ),
    })
    expect(shown.status).toBe(422)
    expect(shown.json.error.details[0].message).toBe('NOT_RECOGNIZED')
  })
})

describe('results with their photos', () => {
  let photoLink: string

  beforeAll(async () => {
    const uploaded = await lead.upload(`${P()}/files`, [{ name: 'bukti.png', data: await uiPng() }])
    await h.files.idle()
    photoLink = `${BASE}projects/${project.code}/berkas/${uploaded.json.files[0].id}`
  })

  it('adds each row as an attempt without a UAT, linking photos from their link, once', async () => {
    const code = (await lead.get(`${P()}/test-cases?page_size=100`)).json.data.find(
      (c: { title: string }) => c.title === 'Hapus loker',
    ).case_code
    const rows = [
      [
        'Kode skenario',
        'Hasil',
        'Hasil aktual',
        'Dilaporkan oleh',
        'Email pelapor',
        'Waktu uji (WIB)',
        'Link bukti',
      ],
      [
        code,
        'Tidak sesuai',
        'Tombol diam saja',
        'Pak Joko',
        'joko@contoh.invalid',
        '2026-11-20 09:30',
        photoLink,
      ],
      [code, 'Sesuai', '', 'Bu Ani', 'bukan-email', '2026-11-21 10:00', ''],
      ['TIDAK-ADA-1', 'Sesuai', '', '', '', '', ''],
    ]
    const file = { name: 'hasil.xlsx', data: xlsx(rows, 'Hasil') }
    const shown = await preview('results', file)
    expect(shown.json.counts).toMatchObject({ CREATE: 2, ERROR: 1 })
    expect(shown.json.files).toEqual({ linked: 1, uploaded: 0, missing: 0 })
    expect(shown.json.rows[1].messages).toContainEqual({
      level: 'warning',
      code: 'INVALID_EMAIL',
      value: 'bukan-email',
    })
    const applied = await lead.post(`${P()}/transfer/import/results/apply`, {
      token: shown.json.token,
      options: {},
    })
    expect(applied.json).toMatchObject({ counts: { CREATE: 2, ERROR: 1 }, files: { linked: 1 } })

    const id = (await lead.get(`${P()}/test-cases?page_size=100`)).json.data.find(
      (c: { case_code: string }) => c.case_code === code,
    ).id
    const detail = (await lead.get(`${P()}/test-cases/${id}`)).json
    expect(detail.results.map((r: { result_status: string }) => r.result_status)).toEqual([
      'PASSED',
      'FAILED',
    ])
    expect(detail.results[1]).toMatchObject({
      run_kind: 'ROUTINE',
      tested_at: '2026-11-20T02:30:00.000Z',
      reporter: { name: 'Pak Joko', email: 'joko@contoh.invalid' },
      files: [{ original_filename: 'bukti.png', evidence_type: 'SCREENSHOT' }],
    })

    // The same file again: nothing new.
    const twice = await preview('results', file)
    expect(twice.json.counts).toMatchObject({ CREATE: 0, SKIP: 2, ERROR: 1 })
  })

  it('downloads results as a ZIP with the photos, which imports into another project', async () => {
    const res = await lead.raw(
      `${P()}/transfer/export/results?format=zip&link_base=${encodeURIComponent(BASE)}`,
    )
    expect(res.status).toBe(200)
    const entries = readZipEntries(res.bytes) ?? []
    const names = entries.map((e) => e.name)
    expect(names).toContain('Hasil.xlsx')
    const photo = names.find((n) => n.startsWith('Bukti/'))
    expect(photo).toMatch(/^Bukti\/UAT-LOKER-\d+\/1-1 bukti/)
    const workbook = extractZipEntry(
      res.bytes,
      entries.find((e) => e.name === 'Hasil.xlsx')!,
    )
    const read = readTransferSheet(RESULT_COLUMNS, sheetsOf(workbook)[0]!.rows)
    expect(read?.rows.find((r) => r.values.evidence_files)?.values.evidence_files).toBe(photo)

    // A second project with the same scenario codes takes the ZIP, photos included.
    const other = await createProject(h.pool)
    await h.pool.query(
      'INSERT INTO project_members (project_id, user_id, role_code) SELECT ?, user_id, role_code FROM project_members WHERE project_id = ?',
      [other.id, project.id],
    )
    await lead.post(`/projects/${other.code}/modules`, {
      module_code: 'LOKER',
      name: 'Lapor Loker',
    })
    const codes = read!.rows.map((r) => r.values.code!)
    for (const code of [...new Set(codes)]) {
      await lead.post(`/projects/${other.code}/test-cases`, {
        case_code: code,
        module_code: 'LOKER',
        title: 'Salinan',
        expected_result: 'Tersimpan',
        case_status: 'READY',
      })
    }
    const shown = await lead.upload(`/projects/${other.code}/transfer/import/results/preview`, [
      { name: 'hasil.zip', data: res.bytes },
    ])
    expect(shown.status).toBe(200)
    expect(shown.json.files.uploaded).toBe(1)
    const applied = await lead.post(`/projects/${other.code}/transfer/import/results/apply`, {
      token: shown.json.token,
      options: { destination: 'ROUTINE' },
    })
    expect(applied.json, JSON.stringify(applied.json)).toMatchObject({
      files: { uploaded: 1, missing: 0 },
    })
  })

  it('can put old results in a new, finished UAT instead', async () => {
    const code = (await lead.get(`${P()}/test-cases?page_size=100`)).json.data.find(
      (c: { title: string }) => c.title === 'Simpan loker baru',
    ).case_code
    const file = {
      name: 'acara-lama.csv',
      data: Buffer.from(
        `Kode skenario,Hasil,Waktu uji (WIB)\r\n${code},Sesuai,2026-10-01 08:00\r\n`,
      ),
    }
    const shown = await preview('results', file, '?destination=NEW_UAT&uat_name=UAT%20Oktober')
    expect(shown.json.counts.CREATE).toBe(1)
    await lead.post(`${P()}/transfer/import/results/apply`, {
      token: shown.json.token,
      options: { destination: 'NEW_UAT', uat_name: 'UAT Oktober' },
    })
    const uats = (await lead.get(`${P()}/uats`)).json as { name: string; status_code: string }[]
    expect(uats.find((u) => u.name === 'UAT Oktober')).toMatchObject({ status_code: 'COMPLETED' })
  })
})

describe('problems', () => {
  it('updates a problem by its code, following the status rules', async () => {
    const bug = await lead.post(`${P()}/defects`, {
      title: 'Tombol simpan diam',
      severity_code: 'MEDIUM',
      priority_code: 'MEDIUM',
      evidence: [await lead.proof(project.code)],
    })
    expect(bug.status).toBe(201)
    const res = await lead.raw(`${P()}/transfer/export/bugs`)
    const rows = sheetsOf(res.bytes)[0]!.rows
    const col = (name: string) => rows[0]!.indexOf(name)
    const edited = rows.map((r, i) =>
      i === 0
        ? r
        : r.map((c, j) =>
            j === col('Status') ? 'Sedang diperbaiki' : j === col('Tingkat dampak') ? 'Berat' : c,
          ),
    )
    const fresh = rows[0]!.map((h) =>
      h === 'Judul' ? 'Masalah dari Excel' : h === 'Status' ? 'Selesai' : '',
    )
    const shown = await preview('bugs', {
      name: 'masalah.xlsx',
      data: xlsx([...edited, fresh], 'Masalah'),
    })
    expect(shown.json.counts).toMatchObject({ UPDATE: 1, CREATE: 1 })
    await lead.post(`${P()}/transfer/import/bugs/apply`, { token: shown.json.token, options: {} })
    const list = (await lead.get(`${P()}/defects?page_size=100`)).json.data as {
      title: string
      status_code: string
      severity_code: string
    }[]
    expect(list.find((d) => d.title === 'Tombol simpan diam')).toMatchObject({
      status_code: 'IN_PROGRESS',
      severity_code: 'HIGH',
    })
    expect(list.find((d) => d.title === 'Masalah dari Excel')?.status_code).toBe('CLOSED')
  })
})

describe('UAT people and groups', () => {
  it('adds groups with their features and people, and never removes anyone', async () => {
    const uat = await lead.post(`${P()}/uats`, {
      cycle_id: fase,
      name: 'UAT Desember',
      module_ids: [
        (await lead.get(`${P()}/modules`)).json.find(
          (m: { module_code: string }) => m.module_code === 'LOKER',
        ).id,
      ],
    })
    expect(uat.status).toBe(201)
    const uatId = uat.json.id
    const file = {
      name: 'peserta.zip',
      data: zip([
        {
          name: 'uat.xlsx',
          data: Buffer.from(
            buildXlsx([
              {
                name: 'Peserta',
                header: ['Nama', 'Email', 'Kelompok', 'Nomor meja'],
                rows: [
                  ['Bu Wati', '', 'Meja Satu', '1'],
                  ['Pak Darto', `darto-${unique('x')}@contoh.invalid`, 'Meja Satu', '1'],
                ],
              },
              {
                name: 'Kelompok',
                header: ['Nomor meja', 'Kelompok', 'Fitur'],
                rows: [['1', 'Meja Satu', 'Lapor Loker\nTidak Ada']],
              },
            ]),
          ),
        },
      ]),
    }
    const shown = await preview('uat', file, `?uat=${uatId}`)
    expect(shown.status).toBe(200)
    expect(shown.json.counts).toMatchObject({ CREATE: 3 })
    expect(JSON.stringify(shown.json.rows)).toContain('FEATURE_NOT_IN_UAT')
    const applied = await lead.post(`${P()}/transfer/import/uat/apply`, {
      token: shown.json.token,
      options: { uat: uatId },
    })
    expect(applied.status).toBe(200)
    const people = (await lead.get(`${P()}/uats/${uatId}/participants`)).json as {
      name: string
      group: { name: string } | null
    }[]
    expect(people.map((p) => [p.name, p.group?.name])).toEqual([
      ['Bu Wati', 'Meja Satu'],
      ['Pak Darto', 'Meja Satu'],
    ])
    // The export reads back as "nothing to change" and holds no card code.
    const res = await lead.raw(`${P()}/transfer/export/uat?uat=${uatId}`)
    expect(res.bytes.toString('latin1')).not.toMatch(/access_code/)
    const again = await preview('uat', { name: 'uat.xlsx', data: res.bytes }, `?uat=${uatId}`)
    expect(again.json.counts).toMatchObject({ CREATE: 0, UPDATE: 0, UNCHANGED: 3 })
  })
})

describe('accounts', () => {
  it('is for the Super Admin: new people without a password, Super Admins untouched', async () => {
    expect((await lead.raw('/admin/transfer/export/accounts')).status).toBe(403)
    const owner = await createUser(h.pool, { name: 'Pemilik', superAdmin: true })
    const admin = new Client(h)
    await admin.login(owner.email)
    const email = `baru-${unique('a')}@contoh.invalid`
    const file = {
      name: 'akun.csv',
      data: Buffer.from(
        `Nama,Email,Peran situs\r\nOrang Baru,${email},Admin\r\nPemilik,${owner.email},Pengguna\r\n`,
      ),
    }
    const shown = await admin.upload('/admin/transfer/import/accounts/preview', [file])
    expect(shown.status).toBe(200)
    expect(shown.json.counts).toMatchObject({ CREATE: 1, SKIP: 1 })
    await admin.post('/admin/transfer/import/accounts/apply', {
      token: shown.json.token,
      options: {},
    })
    const users = (await admin.get(`/admin/users?q=${encodeURIComponent(email)}`)).json
    expect(users[0]).toMatchObject({
      display_name: 'Orang Baru',
      system_role: 'ADMIN',
      has_password: false,
    })
    const res = await admin.raw('/admin/transfer/export/accounts')
    expect(res.status).toBe(200)
    expect(sheetsOf(res.bytes)[0]?.rows[0]).toEqual([
      'Nama',
      'Email',
      'Peran situs',
      'Status',
      'Proyek',
      'Terakhir masuk (WIB)',
    ])
  })
})
