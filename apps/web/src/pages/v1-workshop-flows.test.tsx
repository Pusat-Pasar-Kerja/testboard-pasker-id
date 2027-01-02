import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { ApiClientError } from '../services/api-client'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'
import { pickPhoto, publicReportFiles, tableProof, writeMyName } from '../test/files'

/**
 * Mode Workshop (ADR 0016) inside a UAT (ADR 0019) in the demo data: public UAT, public Bug
 * Reporting, group cards, easy answers.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const cycle = db.cycles.find((c) => c.projectId === project.id)!
  // The workshop UAT of the demo: three numbered groups with cards.
  const uat = db.runs.find((r) => r.projectId === project.id && r.status_code === 'ACTIVE')!
  const reporting = db.bugReporting.find((b) => b.projectId === project.id)!
  return { db, dataSource, project, cycle, uat, reporting }
}

describe('public front page, public UAT and public Bug Reporting', () => {
  it('lists the public UAT and shows only the switched-on data', async () => {
    const user = userEvent.setup()
    const { dataSource, uat } = setup()
    renderRoute('/publik', { dataSource })

    expect(
      await screen.findByRole('heading', { name: /Bersama memastikan layanan Pasar Kerja/ }),
    ).toBeInTheDocument()
    const card = (await screen.findByRole('heading', { name: uat.name })).closest(
      'li',
    ) as HTMLElement
    expect(within(card).getByText(/Forum workshop UAT bersama/)).toBeInTheDocument()
    await user.click(within(card).getByRole('link', { name: /Lihat UAT Ini/ }))

    expect(
      await screen.findByRole('heading', { name: 'Fitur yang Dikerjakan' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Meja 1').length).toBeGreaterThan(0)
    // Problems live in the project's Bug Reporting, with its own switch.
    await user.click(screen.getByRole('link', { name: /Lihat Daftar Masalah/ }))
    const bugs = await screen.findAllByText(/^BUG-/)
    expect(bugs.length).toBeGreaterThan(0)
    // Reporter and description are switched off in the demo Bug Reporting.
    expect(screen.queryByText('Dilaporkan oleh')).not.toBeInTheDocument()
  })

  it('sums up every public UAT on the front page, counting only what each one shows', async () => {
    const { db, dataSource } = setup()
    renderRoute('/publik', { dataSource })
    const totals = (
      await screen.findByRole('heading', { name: 'Ringkasan Semua UAT yang Dibuka' })
    ).closest('section') as HTMLElement
    const open = db.runs.filter((r) => r.is_public).length
    expect(within(totals).getByText('UAT Dibuka').closest('div')).toHaveTextContent(
      `UAT Dibuka${open}`,
    )
    expect(within(totals).getByText('Skenario Sudah Dicoba')).toBeInTheDocument()
    expect(within(totals).getByText('Masalah Dilaporkan')).toBeInTheDocument()
    expect(within(totals).getByRole('img', { name: /sudah dicoba/ })).toBeInTheDocument()
  })

  it('says so when a UAT is not public', async () => {
    const { dataSource, uat } = setup()
    uat.is_public = false
    renderRoute(`/publik/uat/${uat.id}`, { dataSource })
    expect(await screen.findByText(/tidak dibuka untuk umum/)).toBeInTheDocument()
  })

  it('opens the public UAT of an old printed Fase link', async () => {
    const { dataSource, cycle } = setup()
    const { router } = renderRoute(`/publik/${cycle.id}`, { dataSource })
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/publik\/uat\/\d+$/))
  })

  it('takes a report from the public form; it shows only after an Admin reviewed it', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, reporting } = setup()
    reporting.accept_reports = true
    renderRoute(`/publik/masalah/${project.project_code}`, { dataSource })
    await user.type(await screen.findByLabelText(/Judul Singkat/), 'Tombol lamar tidak merespons')
    await user.type(
      screen.getByLabelText(/Apa yang terjadi/),
      'Setelah menekan Lamar, tidak terjadi apa-apa.',
    )
    // The public does not know the Fase: it picks the part, or says it does not know.
    expect(screen.queryByLabelText(/Fase/)).toBeNull()
    await user.selectOptions(screen.getByLabelText(/Bagian yang Bermasalah/), 'Lowongan Kerja')
    await user.type(screen.getByLabelText(/Di halaman mana/), 'halaman detail lowongan')
    await user.type(screen.getByLabelText(/Nama Anda/), 'Warga')
    await pickPhoto(user)
    await user.click(screen.getByRole('checkbox', { name: /Saya setuju laporan ini/ }))
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await screen.findByText('Terima kasih, laporan diterima.')).toBeInTheDocument()
    const report = db.defects.at(-1)!
    expect(report).toMatchObject({ title: 'Tombol lamar tidak merespons', source_kind: 'PUBLIC' })
    expect(db.modules.find((m) => m.id === report.moduleId)?.name).toBe('Lowongan Kerja')
    expect(report.description).toContain('Halaman: halaman detail lowongan')
    expect(report.cycleId).toBeNull()
    expect(report.files).toHaveLength(1)
    expect(report.reviewedAt ?? null).toBeNull()
    const waiting = await dataSource.listPublicReports(project.project_code)
    expect(waiting.map((r) => r.title)).toContain('Tombol lamar tidak merespons')
  })

  it('tells the Admin which part and which page a public report is about', async () => {
    const { db, dataSource, project, reporting } = setup()
    reporting.accept_reports = true
    const send = async (report: {
      title: string
      description: string
      module_id: string | null
      feature?: string
    }) => {
      const files = await publicReportFiles(dataSource, project.project_code)
      await dataSource.sendPublicBugReport(project.project_code, {
        ...report,
        consent: true,
        files,
      })
    }
    const loker = db.modules.find((m) => m.name === 'Lowongan Kerja')!
    await send({
      title: 'Tombol lamar tidak merespons',
      description: 'Setelah menekan Lamar, tidak terjadi apa-apa.',
      module_id: loker.id,
      feature: 'halaman detail lowongan',
    })
    await send({
      title: 'Huruf terlalu kecil',
      description: 'Sulit dibaca oleh orang tua.',
      module_id: null,
    })
    renderRoute(`/projects/${project.project_code}/bugs?tab=laporan`, { dataSource })
    const card = (title: string) => screen.getByText(title).closest('li')!
    await screen.findByText('Tombol lamar tidak merespons')
    const known = card('Tombol lamar tidak merespons')
    expect(within(known).getByText('Fitur: Lowongan Kerja')).toBeInTheDocument()
    expect(within(known).getByText('Halaman: halaman detail lowongan')).toBeInTheDocument()
    const unknown = card('Huruf terlalu kecil')
    expect(within(unknown).getByText('Fitur: Tidak Tahu / Lainnya')).toBeInTheDocument()
    expect(within(unknown).queryByText(/^Halaman:/)).toBeNull()
  })
})

describe('table card and Mode Mudah', () => {
  it('rejects a wrong code in plain words', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    renderRoute('/meja', { dataSource })
    await user.type(await screen.findByLabelText(/Kode Meja/), '999999')
    await user.click(screen.getByRole('button', { name: 'Masuk' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Kode tidak dikenal')
  })

  it('signs in from the QR, answers a scenario and reports a problem', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const { router } = renderRoute('/meja#246810', { dataSource })

    expect(
      await screen.findByRole('heading', { name: 'Selamat Datang, Meja 1' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/meja/kerja')
    // The first time Bu Sri is chosen, she gives her e-mail (ADR 0021).
    await user.click(screen.getByRole('radio', { name: /Bu Sri/ }))
    const emailDialog = await screen.findByRole('dialog', { name: 'Email untuk Bu Sri' })
    await user.type(within(emailDialog).getByLabelText(/^Email/), 'sri@contoh.invalid')
    await user.click(within(emailDialog).getByRole('checkbox', { name: /Saya setuju/ }))
    await user.click(within(emailDialog).getByRole('button', { name: 'Simpan Email' }))
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /Bu Sri/ })).toHaveAttribute('aria-checked', 'true'),
    )
    const firstFeature = screen.getAllByRole('link', {
      name: /Mulai menguji|Lanjutkan|Lihat lagi/,
    })[0]!
    await user.click(firstFeature)

    const buttons = await screen.findByText('Setelah mencoba, apakah hasilnya sesuai?')
    expect(buttons).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sesuai' }))
    expect(await screen.findByText('Tersimpan. Terima kasih!')).toBeInTheDocument()
    const passed = db.executions.at(-1)!
    expect(passed).toMatchObject({
      result_status: 'PASSED',
      legacyTester: 'Bu Sri',
      reporterName: 'Bu Sri',
      reporterEmail: 'sri@contoh.invalid',
    })

    await user.click(screen.getByRole('button', { name: /Lanjut ke Skenario Berikutnya/ }))
    await user.click(await screen.findByRole('button', { name: 'Tidak Sesuai' }))
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await screen.findByText(/Ceritakan dulu apa yang terjadi/)).toBeInTheDocument()
    // A photo or file goes with every "Tidak Sesuai" answer.
    expect(
      screen.getByText('Lampirkan minimal satu foto atau berkas sebagai bukti.'),
    ).toBeInTheDocument()
    await user.type(
      screen.getByLabelText(/Apa yang terjadi/),
      'Tombol simpan tidak merespon setelah formulir diisi',
    )
    await pickPhoto(user)
    expect(screen.queryByText('Lampirkan minimal satu foto atau berkas sebagai bukti.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    expect(await screen.findByText(/Masalah dicatat dengan kode BUG-/)).toBeInTheDocument()
    const bug = db.defects.at(-1)!
    expect(bug).toMatchObject({
      actual_behavior: 'Tombol simpan tidak merespon setelah formulir diisi',
      legacyReporterName: 'Bu Sri',
    })
    expect(db.executions.at(-1)?.files).toHaveLength(1)
  })

  it('keeps a table card out of the staff pages', async () => {
    const { dataSource } = setup()
    await dataSource.joinWorkshop('135791')
    const { router } = renderRoute('/projects/DEMO-KARIR/test-cases', { dataSource })
    expect(
      await screen.findByRole('heading', { name: 'Selamat Datang, Meja 2' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/meja/kerja')
  })

  it('adds "Saya juga mengalami" to a problem from another table', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    await dataSource.joinWorkshop('246810')
    const runCase = (
      await dataSource.listWorkshopCases(
        (await dataSource.getWorkshopSession()).features[0]!.module.id,
      )
    )[0]!
    await dataSource.saveWorkshopResult(runCase.run_case_id, {
      result_status: 'FAILED',
      note: 'Halaman kosong setelah login',
      tester_name: 'Bu Ratna',
      evidence: [await tableProof(dataSource)],
    })
    await dataSource.logout()
    await dataSource.joinWorkshop('135791')
    renderRoute('/meja/kerja/masalah', { dataSource })
    const item = (await screen.findByText(/Halaman kosong setelah login/)).closest(
      'li',
    ) as HTMLElement
    await user.click(within(item).getByRole('button', { name: 'Saya Juga Mengalami' }))
    // Nobody signs in at a table, so it asks who this is from first (ADR 0033).
    await user.click(within(item).getByRole('button', { name: 'Kirim' }))
    expect(
      await within(item).findByText('Pilih atau tulis nama Anda dulu.', { selector: 'p' }),
    ).toBeInTheDocument()
    await writeMyName(user, 'Pak Wayan')
    await user.click(within(item).getByRole('button', { name: 'Kirim' }))
    expect(await within(item).findByText('Meja Ini Sudah Mencatat')).toBeInTheDocument()
    expect(within(item).getByText('1 lainnya juga mengalami')).toBeInTheDocument()
    expect(db.defects.at(-1)?.actual_behavior).toBe('Halaman kosong setelah login')
  })
})

describe('facilitator side', () => {
  it('creates a numbered group and shows its card code', async () => {
    const user = userEvent.setup()
    const { db, dataSource, uat } = setup()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=kelompok`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Buat Meja' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Nama Meja/), 'Meja Tamu')
    const number = within(dialog).getByLabelText(/^Nomor Meja/)
    await user.clear(number)
    await user.type(number, '9')
    await user.click(within(dialog).getByRole('button', { name: 'Simpan' }))
    const card = (await screen.findByText('Meja Tamu · Meja 9')).closest('li') as HTMLElement
    expect(within(card).getByText(/^\d{3} \d{3}$/)).toBeInTheDocument()
    expect(within(card).getByText('Aktif')).toBeInTheDocument()
    expect(db.tables.find((t) => t.name === 'Meja Tamu')).toMatchObject({
      runId: uat.id,
      tableNumber: 9,
    })
  })

  it('switches the UAT public page off with its main switch', async () => {
    const user = userEvent.setup()
    const { dataSource, uat } = setup()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=publik`, { dataSource })
    const members = await screen.findByRole('checkbox', { name: /Nama Anggota Kelompok/ })
    expect(members).not.toBeChecked()
    await user.click(members)
    await user.click(screen.getByRole('button', { name: 'Simpan Tampilan Publik' }))
    await waitFor(() => expect(uat.public_fields).toContain('features.members'))
    // Problem fields are not here: they belong to Bug Reporting.
    expect(screen.queryByRole('checkbox', { name: /Pelapor/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('switch', { name: /Tampilkan UAT Ini di Halaman Depan/ }))
    await user.click(screen.getByRole('button', { name: 'Simpan Tampilan Publik' }))
    await waitFor(() => expect(uat.is_public).toBe(false))
  })

  it('switches a Bug Reporting field on with its own switch', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    renderRoute('/projects/DEMO-KARIR/bugs?tab=publik', { dataSource })
    const reporter = await screen.findByRole('checkbox', { name: /Pelapor/ })
    expect(reporter).not.toBeChecked()
    await user.click(reporter)
    await user.click(screen.getByRole('button', { name: 'Simpan Tampilan Publik' }))
    await waitFor(() =>
      expect(db.bugReporting.find((r) => r.projectId === project.id)?.public_fields).toContain(
        'bugs.reporter',
      ),
    )
  })

  it('asks before changing what the public page shows for a feature', async () => {
    const user = userEvent.setup()
    const { dataSource, uat } = setup()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=fitur`, { dataSource })
    const groups = await screen.findAllByRole('radiogroup', { name: /^Status Fitur / })
    const first = groups[0] as HTMLElement
    const hidden = within(first).getByRole('radio', { name: 'Disembunyikan' })
    await user.click(hidden)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(/Menjadi "Disembunyikan"\?/)
    expect(dialog).toHaveTextContent(/tidak tampil di halaman publik/)
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(hidden).toHaveAttribute('aria-checked', 'false')

    await user.click(hidden)
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Ubah Status' }),
    )
    await waitFor(() =>
      expect(within(first).getByRole('radio', { name: 'Disembunyikan' })).toHaveAttribute(
        'aria-checked',
        'true',
      ),
    )
  })

  it('reviews a problem sent by a table', async () => {
    const user = userEvent.setup()
    const { db, dataSource, uat } = setup()
    await dataSource.joinWorkshop('246810')
    const feature = (await dataSource.getWorkshopSession()).features[0]!
    const scenario = (await dataSource.listWorkshopCases(feature.module.id))[0]!
    const saved = await dataSource.saveWorkshopResult(scenario.run_case_id, {
      result_status: 'FAILED',
      note: 'Muncul pesan error merah',
      tester_name: 'Bu Ratna',
      evidence: [await tableProof(dataSource)],
    })
    await dataSource.logout()
    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=masuk`, { dataSource })
    const item = (await screen.findByText('Muncul pesan error merah')).closest('li') as HTMLElement
    await user.click(within(item).getByRole('radio', { name: 'Berat' }))
    await waitFor(() =>
      expect(db.defects.find((d) => d.id === saved.defect?.id)?.severity_code).toBe('HIGH'),
    )
    await user.click(within(item).getByRole('button', { name: 'Sudah Ditinjau' }))
    expect(await screen.findByText(/Tidak ada masalah yang menunggu ditinjau/)).toBeInTheDocument()
  })

  it('prints table cards with a QR code, the table number and the 6-digit code', async () => {
    const { dataSource, uat } = setup()
    renderRoute(`/cetak/kartu/DEMO-KARIR/${uat.id}`, { dataSource })
    expect(
      await screen.findByRole('img', { name: /Kode QR untuk Masuk sebagai Meja 1/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('246 810')).toBeInTheDocument()
    expect(screen.getAllByText('Meja 1').length).toBeGreaterThan(0)
  })

  it('says the table number once when the name already is that number, in either language', async () => {
    const { db, dataSource, uat } = setup()
    const second = db.tables.find((t) => t.runId === uat.id && t.name === 'Meja 2')!
    second.name = 'Kelompok Lansia'
    const view = renderRoute(`/cetak/kartu/DEMO-KARIR/${uat.id}`, { dataSource })
    const card = (name: string) =>
      screen.getByRole('heading', { name }).closest('article') as HTMLElement
    await screen.findByRole('heading', { name: 'Meja 1' })
    expect(within(card('Meja 1')).getAllByText('Meja 1')).toHaveLength(1)
    // Another name keeps its number above it.
    expect(within(card('Kelompok Lansia')).getByText('Meja 2')).toBeInTheDocument()
    view.unmount()

    // After sign-in the profile language decides.
    await dataSource.updateProfile({ preferred_locale: 'en' })
    renderRoute(`/cetak/kartu/DEMO-KARIR/${uat.id}`, { dataSource, locale: 'en' })
    await screen.findByRole('heading', { name: 'Meja 1' })
    expect(within(card('Meja 1')).queryByText('Table 1')).not.toBeInTheDocument()
    expect(within(card('Kelompok Lansia')).getByText('Table 2')).toBeInTheDocument()
  })

  it('shows every group on the big screen', async () => {
    const { dataSource, uat } = setup()
    renderRoute(`/layar/DEMO-KARIR/${uat.id}`, { dataSource })
    expect(await screen.findByRole('heading', { name: uat.name })).toBeInTheDocument()
    expect(screen.getByText(/Meja 1/)).toBeInTheDocument()
    expect(screen.getByText(/Meja 3/)).toBeInTheDocument()
  })
})

describe('answers kept on the device when the internet drops', () => {
  it('keeps an answer, shows it as waiting, and sends it once the connection is back', async () => {
    window.localStorage.clear()
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    let online = false
    const flaky = {
      ...dataSource,
      saveWorkshopResult: async (...args: Parameters<typeof dataSource.saveWorkshopResult>) => {
        if (!online) throw new ApiClientError(0, 'INTERNAL_ERROR', 'Network error', null)
        return dataSource.saveWorkshopResult(...args)
      },
    }
    await dataSource.joinWorkshop('246810')
    const sri = (await dataSource.getWorkshopSession()).table.members.find(
      (m) => m.name === 'Bu Sri',
    )!
    await dataSource.setTableMemberContact(sri.id, { email: 'sri@contoh.invalid', consent: true })
    renderRoute('/meja/kerja', { dataSource: flaky })
    await user.click(
      (await screen.findAllByRole('link', { name: /Mulai menguji|Lanjutkan|Lihat lagi/ }))[0]!,
    )
    // Who is answering, asked right on the scenario.
    await user.click(await screen.findByRole('radio', { name: 'Bu Sri' }))
    const before = db.executions.length
    await user.click(await screen.findByRole('button', { name: 'Sesuai' }))
    expect(await screen.findByText('Disimpan di Perangkat Ini')).toBeInTheDocument()
    expect(screen.getByText(/1 jawaban belum terkirim/)).toBeInTheDocument()
    expect(db.executions.length).toBe(before)

    online = true
    await user.click(screen.getByRole('button', { name: 'Kirim Sekarang' }))
    await waitFor(() =>
      expect(screen.queryByText(/jawaban belum terkirim/)).not.toBeInTheDocument(),
    )
    expect(db.executions.length).toBe(before + 1)
    expect(db.executions.at(-1)?.result_status).toBe('PASSED')
  })
})

describe('guide and public preview for staff', () => {
  it('offers the guide and the public site under Bantuan, not in the project menu', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    renderRoute('/projects/DEMO-KARIR/dashboard', { dataSource })
    const menu = await screen.findByRole('navigation', { name: 'Navigasi Utama' })
    expect(within(menu).queryByRole('link', { name: /Panduan|Halaman publik/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Bantuan' }))
    const panel = await screen.findByRole('dialog')
    expect(within(panel).getByRole('link', { name: /panduan lengkap/i })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/panduan/),
    )
    expect(within(panel).getByRole('link', { name: 'Lihat Halaman Publik' })).toHaveAttribute(
      'href',
      '/publik',
    )
  })

  it('previews a closed UAT with the chosen data before publishing', async () => {
    const { dataSource, uat } = setup()
    uat.is_public = false
    renderRoute(`/publik/uat/${uat.id}?pratinjau=1&data=features.list`, { dataSource })
    expect(await screen.findByText('Pratinjau.')).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Fitur yang Dikerjakan' }),
    ).toBeInTheDocument()
    // Progress per feature was not chosen for the preview.
    expect(screen.queryByText(/sudah dicoba/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Buka TestBoard/ })).toBeInTheDocument()
  })
})
