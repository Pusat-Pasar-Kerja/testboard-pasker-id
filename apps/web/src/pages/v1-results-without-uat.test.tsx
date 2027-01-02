import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'
import { pickPhoto, teamProof } from '../test/files'

/**
 * Results without a UAT and "Dilaporkan oleh" (ADR 0021), in the demo data: a scenario shows
 * every result in one place, an Admin records one straight from the scenario, each result
 * says who reported it, a person at a table gives their e-mail once, and the privacy policy
 * is one click away wherever personal data is asked.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const used = new Set(db.runCases.map((rc) => rc.caseId))
  // A scenario nobody has tried yet, in no UAT at all.
  const fresh = db.cases.find(
    (c) => c.projectId === project.id && c.case_status !== 'ARCHIVED' && !used.has(c.id),
  )!
  return { db, dataSource, project, fresh }
}

describe('results on the scenario page', () => {
  it('records a result without a UAT and shows it on the scenario', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, fresh } = setup()
    const { router } = renderRoute(
      `/projects/${project.project_code}/test-cases/${fresh.id}?tab=results`,
      { dataSource },
    )

    expect(
      await screen.findByText('Belum ada yang mengisi hasil skenario ini.'),
    ).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Catat Hasil' })[0]!)

    // The usual result form, inside the scenario's own "Tanpa UAT" place.
    const back = await screen.findByRole('link', { name: 'Kembali ke Skenario' })
    expect(back).toHaveAttribute(
      'href',
      `/projects/${project.project_code}/test-cases/${fresh.id}?tab=results`,
    )
    expect(screen.queryByRole('link', { name: /Berikutnya/ })).not.toBeInTheDocument()
    // Signed in: the reporter is the account, nothing to type.
    expect(screen.getByText('Demo Admin · admin@demo.invalid')).toBeInTheDocument()

    await user.click(
      within(screen.getByRole('group', { name: 'Hasil Uji' })).getByRole('radio', {
        name: 'Sesuai',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/projects/${project.project_code}/test-cases/${fresh.id}`,
      ),
    )
    const results = await screen.findByRole('tabpanel')
    expect(await within(results).findByText('Percobaan 1 · Tanpa UAT')).toBeInTheDocument()
    expect(
      within(results).getByText(/Dilaporkan oleh Demo Admin \(admin@demo\.invalid\)/),
    ).toBeInTheDocument()
    expect(db.runs.find((r) => r.kind === 'ROUTINE')).toMatchObject({ name: 'Tanpa UAT' })
    // Never counted or listed as a UAT.
    expect((await dataSource.listUats(project.project_code)).map((u) => u.name)).not.toContain(
      'Tanpa UAT',
    )
  })

  it('takes another reporter, without the account e-mail', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, fresh } = setup()
    const target = await dataSource.recordWithoutUat(project.project_code, fresh.id)
    renderRoute(
      `/projects/${project.project_code}/runs/${target.run_id}/cases/${target.run_case_id}`,
      { dataSource },
    )

    await user.click(await screen.findByText('Dilaporkan oleh'))
    const name = screen.getByLabelText(/^Nama Pelapor/)
    expect(name).toHaveValue('Demo Admin')
    expect(screen.getByLabelText(/^Email Pelapor/)).toHaveValue('admin@demo.invalid')
    await user.clear(name)
    await user.click(
      within(screen.getByRole('group', { name: 'Hasil Uji' })).getByRole('radio', {
        name: 'Sesuai',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))
    expect(await screen.findByText('Tulis satu nama pelapor.')).toBeInTheDocument()

    await user.type(name, 'Pak Joko')
    // Another person's name: the account's e-mail is not theirs.
    expect(screen.getByLabelText(/^Email Pelapor/)).toHaveValue('')
    await user.type(screen.getByLabelText(/^Email Pelapor/), 'joko@contoh')
    await user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))
    expect(await screen.findByText('Format email tidak valid.')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Email Pelapor/), '.invalid')
    await user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))

    await waitFor(() => expect(db.executions.at(-1)).toMatchObject({ reporterName: 'Pak Joko' }))
    expect(db.executions.at(-1)).toMatchObject({
      reporterEmail: 'joko@contoh.invalid',
      testerId: db.currentUserId,
    })
  })

  it('shows the latest result of each scenario in the Fase lists', async () => {
    const { dataSource, project, fresh } = setup()
    const target = await dataSource.recordWithoutUat(project.project_code, fresh.id)
    await dataSource.createExecution(
      project.project_code,
      target.run_case_id,
      {
        result_status: 'FAILED',
        actual_result: 'Tombol simpan diam saja',
        evidence: [await teamProof(dataSource, project.project_code)],
      },
      'hasil-1',
    )
    const list = await dataSource.listTestCases(project.project_code, { page_size: 100 })
    expect(list.data.find((c) => c.id === fresh.id)?.latest_result).toMatchObject({
      result_status: 'FAILED',
    })

    renderRoute(`/projects/${project.project_code}/test-cases/${fresh.id}`, { dataSource })
    // The scenario's header says it has been filled in, and how it went.
    expect(await screen.findAllByText('Tidak Sesuai')).not.toHaveLength(0)
  })
})

describe('the e-mail of a person at a table', () => {
  it('asks once, with consent, before the name is chosen', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    renderRoute('/meja#246810', { dataSource })

    await user.click(await screen.findByRole('radio', { name: /Bu Sri/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Email untuk Bu Sri' })
    await user.click(within(dialog).getByRole('button', { name: 'Simpan Email' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Tulis email yang benar')
    await user.type(within(dialog).getByLabelText(/^Email/), 'sri@contoh.invalid')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan Email' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Centang persetujuan dulu.')
    expect(within(dialog).getByRole('link', { name: 'Baca Kebijakan Privasi' })).toHaveAttribute(
      'href',
      '/privasi',
    )
    await user.click(within(dialog).getByRole('checkbox', { name: /Saya setuju/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Simpan Email' }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Email untuk Bu Sri' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('radio', { name: /Bu Sri/ })).toHaveAttribute('aria-checked', 'true')
    // A contact only: no account behind the name.
    const sri = db.participants.find((p) => p.name === 'Bu Sri')!
    expect(sri).toMatchObject({ contactEmail: 'sri@contoh.invalid', userId: null })
    expect(db.users.some((u) => u.email === 'sri@contoh.invalid')).toBe(false)

    // Asked once: choosing again does not ask.
    await user.click(screen.getByRole('radio', { name: /Bu Sri/ }))
    await user.click(screen.getByRole('radio', { name: /Bu Sri/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks who is answering on the scenario itself when no name is chosen', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    renderRoute('/meja#246810', { dataSource })
    const feature = (
      await screen.findAllByRole('link', { name: /Mulai menguji|Lanjutkan|Lihat lagi/ })
    )[0]!
    await user.click(feature)

    expect(await screen.findByText(/^Tidak perlu akun atau kata sandi/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sesuai' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: /Bu Sri/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Email untuk Bu Sri' })
    await user.type(within(dialog).getByLabelText(/^Email/), 'sri@contoh.invalid')
    await user.click(within(dialog).getByRole('checkbox', { name: /Saya setuju/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Simpan Email' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sesuai' })).toBeEnabled())
    // Who answers stays in view, one tap away from handing the phone to someone else.
    expect(screen.getByText('Mengisi sebagai Bu Sri')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ganti' }))
    expect(screen.getByRole('button', { name: 'Sesuai' })).toBeDisabled()
  })
})

describe('privacy', () => {
  it('explains the data, the rights and who to contact, from the footer', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    await dataSource.updateSiteSettings({ 'site.support_contact': 'Tim Datin Pasker' })
    renderRoute('/panduan', { dataSource })

    const footer = await screen.findByRole('contentinfo')
    await user.click(within(footer).getByRole('link', { name: 'Privasi' }))
    expect(await screen.findByRole('heading', { name: 'Kebijakan Privasi' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hak Anda' })).toBeInTheDocument()
    expect(
      screen.getByText('Menarik kembali persetujuan yang pernah Anda berikan.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Tim Datin Pasker')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Undang-Undang Nomor 27 Tahun 2022/ })).toHaveAttribute(
      'href',
      expect.stringContaining('peraturan.bpk.go.id'),
    )
    // The tab title is set in an effect, which may run just after the page shows.
    await waitFor(() => expect(document.title).toContain('Kebijakan Privasi'))
  })

  it('asks the public reporter to agree before sending', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    db.bugReporting.find((b) => b.projectId === project.id)!.accept_reports = true
    renderRoute(`/publik/masalah/${project.project_code}`, { dataSource })

    await user.type(await screen.findByLabelText(/Judul Singkat/), 'Tombol lamar tidak merespons')
    await user.type(
      screen.getByLabelText(/Apa yang terjadi/),
      'Setelah menekan Lamar, tidak terjadi apa-apa.',
    )
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(
      await screen.findByText('Centang persetujuan ini untuk mengirim laporan.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Pilih bagiannya dulu/)).toBeInTheDocument()
    await user.selectOptions(
      screen.getByLabelText(/Bagian yang Bermasalah/),
      'Tidak Tahu / Lainnya',
    )
    const before = db.defects.length
    await user.click(screen.getByRole('checkbox', { name: /Saya setuju laporan ini/ }))
    // A photo or document is required too.
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(
      await screen.findByText('Lampirkan minimal satu foto atau berkas sebagai bukti.'),
    ).toBeInTheDocument()
    await pickPhoto(user)
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await screen.findByText('Terima kasih, laporan diterima.')).toBeInTheDocument()
    expect(db.defects.length).toBe(before + 1)
    expect(db.defects.at(-1)).toMatchObject({ source_kind: 'PUBLIC', moduleId: null })
  })
})
