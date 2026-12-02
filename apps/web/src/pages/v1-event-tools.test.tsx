import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Event tools of a UAT (ADR 0024) in the demo data: the short link with its QR code and
 * preview picture, the Berita Acara and the attendance list.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const uat = db.runs.find((r) => r.status_code === 'ACTIVE' && r.kind !== 'ROUTINE')!
  return { db, dataSource, uat }
}

/** jsdom draws nothing: a canvas that accepts every call and gives a small JPEG back. */
function drawableCanvas() {
  const context = () => {
    const values: Record<string, unknown> = {}
    return new Proxy(values, {
      get: (target, key: string) => {
        if (key === 'measureText') return (text: string) => ({ width: text.length * 20 })
        if (key === 'createLinearGradient') return () => ({ addColorStop: () => {} })
        return key in target ? target[key] : () => {}
      },
      set: (target, key: string, value) => {
        target[key] = value
        return true
      },
    }) as unknown as CanvasRenderingContext2D
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    context as unknown as HTMLCanvasElement['getContext'],
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(new Blob(['jpeg'], { type: 'image/jpeg' })),
  )
}

const MINUTES = {
  number: 'BA/UAT/01/2026',
  place: 'Jakarta',
  date: '2026-12-02',
  conclusion: 'Layanan siap dipakai.',
  notes: '',
  letterhead: true,
  signers: [
    {
      role: 'Pihak Penguji',
      name: 'Rina Penguji',
      position: 'Ketua Tim',
      nip: '123456789012345678',
    },
  ],
}

describe('Bagikan UAT', () => {
  afterEach(() => vi.restoreAllMocks())

  it('makes a short link with a QR code and saves the preview picture', async () => {
    const user = userEvent.setup()
    const { db, dataSource, uat } = setup()
    drawableCanvas()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=publik`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Buat Tautan Pendek' }))
    // Four characters straight after the website's address (ADR 0026).
    const link = await screen.findByText(/\/(?=[A-HJ-KM-NP-Z]*[2-9])[A-HJ-KM-NP-Z2-9]{4}$/)
    const code = db.shortLinks.find((l) => l.kind === 'UAT' && l.targetId === uat.id)?.code
    expect(link.textContent?.endsWith(`/${code}`)).toBe(true)
    expect(link.textContent).not.toContain('https://')
    expect(screen.getByRole('img', { name: `QR Tautan ${uat.name}` })).toBeInTheDocument()
    expect(screen.getByText(/^Belum disimpan/)).toBeInTheDocument()

    const save = screen.getByRole('button', { name: 'Simpan Gambar Pratinjau' })
    await waitFor(() => expect(save).toBeEnabled())
    await user.click(save)
    expect(await screen.findByText('Gambar pratinjau disimpan.')).toBeInTheDocument()
    expect(await screen.findByText(/^Tersimpan /)).toBeInTheDocument()
    expect(uat.shareImage).toBeTruthy()
  })

  it('opens the public page from a short link, and says when a link is unknown', async () => {
    const { dataSource, uat } = setup()
    uat.shareCode = 'ABCD23'
    const { router } = renderRoute('/u/abcd23', { dataSource })
    await waitFor(() => expect(router.state.location.pathname).toBe(`/publik/uat/${uat.id}`))

    uat.is_public = false
    renderRoute('/u/ABCD23', { dataSource })
    expect(await screen.findByText('Tautan Tidak Ditemukan')).toBeInTheDocument()
  })
})

describe('Dokumen Acara', () => {
  it('keeps the Berita Acara fields typed by the Admin', async () => {
    const user = userEvent.setup()
    const { dataSource, uat } = setup()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=dokumen`, { dataSource })

    const form = (await screen.findByLabelText(/^Nomor/)).closest('form') as HTMLElement
    await user.type(within(form).getByLabelText(/^Nomor/), MINUTES.number)
    await user.type(within(form).getByLabelText(/^Tempat/), MINUTES.place)
    await user.type(within(form).getByLabelText(/^Kesimpulan/), MINUTES.conclusion)
    await user.click(within(form).getByRole('button', { name: 'Tambah Penanda Tangan' }))
    await user.type(within(form).getByLabelText(/^Peran/), 'Pihak Penguji')
    await user.type(within(form).getByLabelText(/^Nama/), 'Rina Penguji')
    // A signer without a name is left out when saving.
    await user.click(within(form).getByRole('button', { name: 'Tambah Penanda Tangan' }))
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText('Berita Acara disimpan.')).toBeInTheDocument()
    expect(uat.minutes).toMatchObject({
      number: MINUTES.number,
      place: MINUTES.place,
      date: null,
      conclusion: MINUTES.conclusion,
      signers: [{ role: 'Pihak Penguji', name: 'Rina Penguji', position: '', nip: '' }],
    })
    expect(screen.getByRole('link', { name: 'Cetak Berita Acara' })).toHaveAttribute(
      'href',
      `/cetak/berita-acara/DEMO-KARIR/${uat.id}`,
    )
    expect(screen.getByRole('link', { name: 'Cetak Daftar Hadir' })).toHaveAttribute(
      'href',
      `/cetak/daftar-hadir/DEMO-KARIR/${uat.id}`,
    )
  })

  it('prints the Berita Acara with the figures of the UAT', async () => {
    const { dataSource, uat } = setup()
    uat.minutes = MINUTES
    const figures = await dataSource.getUatMinutes('DEMO-KARIR', uat.id)
    renderRoute(`/cetak/berita-acara/DEMO-KARIR/${uat.id}`, { dataSource })

    expect(await screen.findByRole('heading', { name: 'Berita Acara' })).toBeInTheDocument()
    expect(screen.getByText('Kementerian Ketenagakerjaan Republik Indonesia')).toBeInTheDocument()
    expect(screen.getByText(`Nomor: ${MINUTES.number}`)).toBeInTheDocument()
    expect(
      screen.getByText(
        /^Pada hari ini Rabu, tanggal dua bulan Desember tahun dua ribu dua puluh enam \(02-12-2026\), bertempat di Jakarta/,
      ),
    ).toBeInTheDocument()
    const total = screen.getByText('Jumlah').closest('tr') as HTMLElement
    expect(within(total).getAllByRole('cell')[1]).toHaveTextContent(String(figures.totals.total))
    expect(figures.features.length).toBeGreaterThan(0)
    for (const feature of figures.features) {
      expect(screen.getByRole('cell', { name: feature.name })).toBeInTheDocument()
    }
    expect(screen.getByText(/^Ditemukan \d+ masalah/)).toBeInTheDocument()
    expect(screen.getByText('Jakarta, 2 Desember 2026')).toBeInTheDocument()
    expect(screen.getByText('Rina Penguji')).toBeInTheDocument()
    expect(screen.getByText('NIP. 123456789012345678')).toBeInTheDocument()
  })

  it('writes the dates in English when the page is in English', async () => {
    const { dataSource, uat } = setup()
    uat.minutes = { ...MINUTES, letterhead: false }
    // After sign-in the profile language decides.
    await dataSource.updateProfile({ preferred_locale: 'en' })
    renderRoute(`/cetak/berita-acara/DEMO-KARIR/${uat.id}`, { dataSource, locale: 'en' })

    expect(await screen.findByRole('heading', { name: 'Official Minutes' })).toBeInTheDocument()
    expect(screen.getByText(/^On Wednesday,? 2 December 2026, at Jakarta/)).toBeInTheDocument()
    expect(screen.getByText('Jakarta, 2 December 2026')).toBeInTheDocument()
    expect(screen.queryByText(/Ministry of Manpower/)).not.toBeInTheDocument()
  })

  it('prints the attendance list by group, with empty rows to fill in', async () => {
    const { db, dataSource, uat } = setup()
    uat.minutes = MINUTES
    renderRoute(`/cetak/daftar-hadir/DEMO-KARIR/${uat.id}?kosong=2`, { dataSource })

    expect(await screen.findByRole('heading', { name: 'Daftar Hadir' })).toBeInTheDocument()
    expect(screen.getByText(': Rabu, 2 Desember 2026')).toBeInTheDocument()
    expect(screen.getByText('Bu Sri').closest('tr')).toHaveTextContent('Meja 1')
    const table = screen.getByRole('columnheader', { name: 'Tanda Tangan' }).closest('table')!
    const people = db.participants.filter((p) => p.runId === uat.id).length
    expect(within(table).getAllByRole('row')).toHaveLength(1 + people + 2)
  })
})
