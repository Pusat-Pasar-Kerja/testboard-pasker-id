import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Tools for a UAT event (ADR 0024): the Berita Acara fields and figures, the short link with
 * its own preview picture, and the small public page chat apps read.
 */
const h = createHarness()
afterAll(() => h.pool.end())

let project: { id: string; code: string }
let lead: Client
let user: Client
let visitor: Client
let uatId: string
const P = () => `/projects/${project.code}`

const jpeg = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 28, g: 61, b: 140 } } })
    .jpeg({ quality: 80 })
    .toBuffer()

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

  const fase = (
    await lead.post(`${P()}/cycles`, {
      cycle_code: 'FASE-E',
      title: 'Fase Acara',
      status_code: 'ACTIVE',
    })
  ).json.id
  const loker = (await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Lapor Loker' }))
    .json.id
  await lead.post(`${P()}/test-cases`, {
    module_code: 'LOKER',
    cycle_id: fase,
    title: 'Simpan loker',
    expected_result: 'Tersimpan',
    case_status: 'READY',
  })
  const uat = await lead.post(`${P()}/uats`, {
    cycle_id: fase,
    name: 'UAT Desember',
    module_ids: [loker],
    // 2 December, 00:00 to 16:00 WIB: one day in Jakarta, two days in UTC.
    starts_at: '2026-12-01T17:00:00.000Z',
    ends_at: '2026-12-02T09:00:00.000Z',
  })
  expect(uat.status).toBe(201)
  uatId = uat.json.id
  await lead.post(`${P()}/uats/${uatId}/participants`, {
    people: [{ name: 'Bu Sri' }, { name: 'Pak Anton' }],
  })
})

describe('Berita Acara', () => {
  it('gives the figures of the UAT and keeps the Admin fields', async () => {
    const first = await lead.get(`${P()}/uats/${uatId}/minutes`)
    expect(first.status).toBe(200)
    expect(first.json).toMatchObject({
      minutes: { number: '', letterhead: true, signers: [] },
      uat: { name: 'UAT Desember', phase: 'Fase Acara' },
      participants: 2,
      features: [{ module_code: 'LOKER', counts: { total: 1 } }],
      defects: { total: 0, open: 0 },
    })

    const saved = await lead.put(`${P()}/uats/${uatId}/minutes`, {
      number: 'BA/UAT/12/2026',
      place: 'Jakarta',
      date: '2026-12-02',
      conclusion: 'Layanan siap dipakai dengan catatan.',
      letterhead: false,
      signers: [
        { role: 'Pihak Penguji', name: 'Rina', position: 'Ketua Tim', nip: '1987' },
        { role: 'Mengetahui', name: 'Budi', position: 'Kepala Pusat' },
      ],
    })
    expect(saved.status).toBe(200)
    expect(saved.json.minutes).toMatchObject({
      number: 'BA/UAT/12/2026',
      letterhead: false,
      signers: [
        { name: 'Rina', nip: '1987' },
        { name: 'Budi', nip: '' },
      ],
    })
    expect((await lead.put(`${P()}/uats/${uatId}/minutes`, { date: '2-12-2026' })).status).toBe(422)
  })

  it('is for the people who manage the project', async () => {
    expect((await user.get(`${P()}/uats/${uatId}/minutes`)).status).toBe(403)
  })
})

describe('short link', () => {
  let code: string

  it('is made once and never changes', async () => {
    expect((await lead.get(`${P()}/uats/${uatId}/share`)).json).toMatchObject({
      code: null,
      image: null,
      is_public: false,
    })
    const made = await lead.post(`${P()}/uats/${uatId}/share`, {})
    // Four characters, always with a digit (ADR 0026).
    expect(made.json.code).toMatch(/^(?=[A-HJ-KM-NP-Z]*[2-9])[A-HJ-KM-NP-Z2-9]{4}$/)
    expect(made.json.path).toBe(made.json.code)
    code = made.json.code
    expect((await lead.post(`${P()}/uats/${uatId}/share`, {})).json.code).toBe(code)
  })

  it('takes only a 1200 x 630 JPEG as its preview picture', async () => {
    const wrong = await lead.upload(`${P()}/uats/${uatId}/share/image`, [
      { name: 'kecil.jpg', data: await jpeg(600, 315) },
    ])
    expect(wrong.status).toBe(422)
    expect(wrong.json.error.details[0].message).toBe('WRONG_SIZE')
    const png = await lead.upload(`${P()}/uats/${uatId}/share/image`, [
      {
        name: 'gambar.png',
        data: await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#fff' } })
          .png()
          .toBuffer(),
      },
    ])
    expect(png.json.error.details[0].message).toBe('NOT_JPEG')
    const ok = await lead.upload(`${P()}/uats/${uatId}/share/image`, [
      { name: 'pratinjau.jpg', data: await jpeg(1200, 630) },
    ])
    expect(ok.status).toBe(200)
    expect(ok.json.image).toMatchObject({ file_id: expect.any(String) })
  })

  it('shows chat apps the UAT preview only while the UAT is public', async () => {
    const closed = await visitor.raw(`/public/s/${code}?base=/testboard/`)
    expect(closed.status).toBe(404)
    // The website explains it: the lower-case address does not come back to Apache.
    expect(closed.bytes.toString('utf8')).toContain(
      `content="0;url=/testboard/${code.toLowerCase()}"`,
    )
    expect((await visitor.raw(`/public/s/${code}/image.jpg`)).status).toBe(404)
    const notPublic = await visitor.get(`/public/s/${code}/target`)
    expect(notPublic.status).toBe(404)
    expect(notPublic.json.error.details[0].message).toBe('NOT_PUBLIC')

    await lead.put(`${P()}/uats/${uatId}/public`, {
      is_public: true,
      public_fields: [],
      public_intro: null,
    })
    const page = await visitor.raw(`/public/s/${code.toLowerCase()}?base=/testboard/`)
    expect(page.status).toBe(200)
    const html = page.bytes.toString('utf8')
    expect(html).toContain('<meta property="og:title" content="UAT Desember">')
    expect(html).toContain(
      '<meta property="og:description" content="Fase Acara · 2 Desember 2026 · ',
    )
    expect(html).toContain(`/testboard/api/v1/public/s/${code}/image.jpg`)
    expect(html).toContain(`/testboard/${code}">`)
    expect(html).toContain(`content="0;url=/testboard/publik/uat/${uatId}"`)
    // Only plain path characters are taken from the address.
    const odd = (await visitor.raw(`/public/s/${code}?base=/%22%3E%3Cscript%3E/`)).bytes
    expect(odd.toString('utf8')).toContain(`content="0;url=/publik/uat/${uatId}"`)
    expect(odd.toString('utf8')).not.toContain('<script>')

    const image = await visitor.raw(`/public/s/${code}/image.jpg`)
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/jpeg')
    expect((await visitor.get(`/public/s/${code}/target`)).json).toEqual({
      kind: 'UAT',
      path: `publik/uat/${uatId}`,
    })
    const unknown = await visitor.get('/public/s/ZZ22/target')
    expect(unknown.status).toBe(404)
    expect(unknown.json.error.details[0].message).toBe('NOT_FOUND')
  })

  it('keeps the first six-character links working', async () => {
    await h.pool.query('UPDATE test_runs SET share_code = ? WHERE id = ?', ['ABC234', uatId])
    const page = await visitor.raw('/public/share/abc234?base=/testboard/')
    expect(page.status).toBe(200)
    expect(page.bytes.toString('utf8')).toContain(`content="0;url=/testboard/publik/uat/${uatId}"`)
    expect((await visitor.get('/public/share/ABC234/target')).json).toEqual({ uat_id: uatId })
  })
})
