import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { pickPhoto, writeMyName } from '../test/files'
import { renderRoute } from '../test/render'

/**
 * Evidence is required (owner's choice, 2 Dec 2026): every problem report and every "Tidak
 * Sesuai" answer carries at least one photo or file. The public form and the table cards take
 * photos and documents (PDF, Word, Excel); the team's forms are covered with the result and
 * problem flows.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  db.bugReporting.find((b) => b.projectId === project.id)!.accept_reports = true
  return { db, dataSource, project }
}

const REQUIRED = 'Lampirkan minimal satu foto atau berkas sebagai bukti.'

describe('the public report form', () => {
  it('needs a photo or document, says why a file is refused, and sends the files with the report', async () => {
    // Files the chooser would hide still reach the server's own check.
    const user = userEvent.setup({ applyAccept: false })
    const { db, dataSource, project } = setup()
    renderRoute(`/publik/masalah/${project.project_code}`, { dataSource })

    const picker = await screen.findByRole('group', { name: /Foto atau Berkas Bukti/ })
    expect(within(picker).getByText(/Wajib, minimal satu/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Judul Singkat/), 'Tombol lamar tidak merespons')
    await user.type(
      screen.getByLabelText(/Apa yang terjadi/),
      'Setelah menekan Lamar, tidak terjadi apa-apa.',
    )
    await user.selectOptions(
      screen.getByLabelText(/Bagian yang Bermasalah/),
      'Tidak Tahu / Lainnya',
    )
    await user.click(screen.getByRole('checkbox', { name: /Saya setuju laporan ini/ }))
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await within(picker).findByRole('alert')).toHaveTextContent(REQUIRED)
    const before = db.defects.length

    // A plain text file is not a photo or a document.
    await user.upload(
      within(picker).getByLabelText('Pilih Gambar atau Berkas'),
      new File(['catatan'], 'catatan.txt', { type: 'text/plain' }),
    )
    expect(await within(picker).findByText('Jenis file tidak diizinkan')).toBeInTheDocument()
    await user.click(within(picker).getByRole('button', { name: 'Hapus catatan.txt' }))

    // A document shows its name instead of a picture.
    await user.upload(
      within(picker).getByLabelText('Pilih Gambar atau Berkas'),
      new File(
        [new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 10])],
        'surat.pdf',
        {
          type: 'application/pdf',
        },
      ),
    )
    expect(within(picker).getByText('surat.pdf')).toBeInTheDocument()
    expect(await within(picker).findByText('Siap', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(within(picker).queryByRole('alert')).toBeNull()
    await pickPhoto(user, picker)

    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await screen.findByText('Terima kasih, laporan diterima.')).toBeInTheDocument()
    expect(db.defects.length).toBe(before + 1)
    expect(db.defects.at(-1)?.files).toHaveLength(2)
    // A new report starts with an empty picker.
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan Lain' }))
    expect(await screen.findByRole('group', { name: /Foto atau Berkas Bukti/ })).toBeInTheDocument()
    expect(screen.queryByText('surat.pdf')).toBeNull()
  })

  it('speaks English too', async () => {
    const { dataSource, project } = setup()
    renderRoute(`/publik/masalah/${project.project_code}`, { dataSource, locale: 'en' })
    const picker = await screen.findByRole('group', { name: /Photo or File as Evidence/ })
    expect(within(picker).getByText(/Required, at least one/)).toBeInTheDocument()
    expect(within(picker).getByRole('button', { name: 'Choose a Picture or File' })).toBeVisible()
  })
})

describe('a new problem from a table card', () => {
  it('is sent only with a photo or file', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    await dataSource.joinWorkshop('246810')
    renderRoute('/meja/kerja/masalah?baru=1', { dataSource })

    const form = (await screen.findByRole('heading', { name: 'Laporkan Masalah Lain' })).closest(
      'section',
    ) as HTMLElement
    const features = within(form).queryAllByRole('radio')
    if (features.length > 0) await user.click(features[0]!)
    await user.type(within(form).getByLabelText(/Apa yang terjadi/), 'Menu lowongan tidak muncul')
    const before = db.defects.length
    await user.click(within(form).getByRole('button', { name: 'Kirim Laporan' }))
    expect(await within(form).findByText(REQUIRED)).toBeInTheDocument()
    expect(within(form).getByText('Pilih atau tulis nama Anda dulu.')).toBeInTheDocument()
    expect(db.defects.length).toBe(before)
    await writeMyName(user, 'Pak Wayan')

    await pickPhoto(user, form)
    expect(within(form).queryByText(REQUIRED)).toBeNull()
    await user.click(within(form).getByRole('button', { name: 'Kirim Laporan' }))
    await waitFor(() => expect(db.defects.length).toBe(before + 1))
    expect(db.defects.at(-1)?.files).toHaveLength(1)
    expect(db.defects.at(-1)).toMatchObject({
      legacyReporterName: 'Pak Wayan',
      reporterContact: 'peserta@contoh.invalid',
    })
  })
})
