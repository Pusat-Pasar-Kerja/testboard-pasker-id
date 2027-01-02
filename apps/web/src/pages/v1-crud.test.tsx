import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Add, edit and delete on every item's own page (ADR 0028, owner's request of 2 Dec 2026),
 * in the demo data: evidence is never lost on the way.
 */
const P = '/projects/DEMO-KARIR'

function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const phase = db.cycles.find((c) => c.projectId === project.id)!
  return { db, dataSource, project, phase }
}

async function gigFeature(setupData: ReturnType<typeof setup>) {
  const { db, dataSource, phase } = setupData
  const second = await dataSource.createCycle('DEMO-KARIR', {
    cycle_code: 'FASE-2',
    title: 'Fase Kedua',
    status_code: 'PLANNED',
  })
  await dataSource.createModule('DEMO-KARIR', { module_code: 'GIG', name: 'Pekerjaan Gig' })
  for (const [cycleId, title] of [
    [phase.id, 'Gig di fase satu'],
    [second.id, 'Gig di fase dua'],
  ] as const) {
    await dataSource.createTestCase('DEMO-KARIR', {
      module_code: 'GIG',
      cycle_id: cycleId,
      title,
      expected_result: 'Berhasil',
      case_status: 'READY',
    })
  }
  return { second, gig: db.modules.find((m) => m.module_code === 'GIG')! }
}

describe('a feature', () => {
  it('is edited on its own page and taken out of one Fase only; it stays in Pengembangan', async () => {
    const user = userEvent.setup()
    const data = setup()
    const { db, dataSource, phase } = data
    const { gig } = await gigFeature(data)
    const { router } = renderRoute(`${P}/fase/${phase.id}/fitur/${gig.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Ubah Fitur' }))
    const form = await screen.findByRole('dialog', { name: 'Ubah Fitur Pekerjaan Gig' })
    const name = within(form).getByLabelText(/^Nama Fitur/)
    // A name another Fitur already has is refused, whatever its letters (ADR 0030).
    await user.clear(name)
    await user.type(name, ' autentikasi ')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await within(form).findByText('Nama ini sudah dipakai Fitur AUTH.')).toBeInTheDocument()
    expect(gig.name).toBe('Pekerjaan Gig')
    await user.clear(name)
    await user.type(name, 'Pekerjaan Gig Harian')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Fitur Pekerjaan Gig Harian disimpan.')).toBeInTheDocument()
    expect(gig.name).toBe('Pekerjaan Gig Harian')

    await user.click(await screen.findByRole('button', { name: 'Keluarkan dari Fase' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Keluarkan Pekerjaan Gig Harian dari Siklus UAT 1 - 2026?',
    })
    expect(
      await within(dialog).findByRole('radio', { name: 'Siklus UAT 1 - 2026 saja' }),
    ).toBeChecked()
    expect(
      within(dialog).getByText('1 skenario yang belum pernah diuji akan dihapus.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText(/tetap tercatat di Pengembangan/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Keluarkan dari Fase' }))
    expect(
      await screen.findByText('Pekerjaan Gig Harian dikeluarkan dari Siklus UAT 1 - 2026.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/fase/${phase.id}`))
    const titles = db.cases.filter((c) => c.moduleId === gig.id).map((c) => c.title)
    expect(titles).toEqual(['Gig di fase dua'])
    expect(db.modules.some((m) => m.id === gig.id)).toBe(true)
  })

  it('shows a feature that is in no Fase, with its problems one click away', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const created = await dataSource.createModule('DEMO-KARIR', {
      module_code: 'ADUAN',
      name: 'Aduan user (Phase 1)',
    })
    db.defects.find((d) => d.projectId === project.id)!.moduleId = created.id
    renderRoute(`${P}/fase/tanpa-fase`, { dataSource })

    const folder = (await screen.findByRole('link', { name: 'Aduan user (Phase 1)' })).closest(
      'li',
    ) as HTMLElement
    expect(within(folder).getByText(/0 skenario · 1 masalah/)).toBeInTheDocument()
    await user.click(within(folder).getByRole('link', { name: 'Aduan user (Phase 1)' }))
    expect(await screen.findByText('1 masalah tercatat untuk fitur ini.')).toBeInTheDocument()
    expect(screen.getByText(/belum ada di Fase mana pun/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Lihat di Bug Reporting' })).toHaveAttribute(
      'href',
      `${P}/bugs?module=${created.id}`,
    )
  })
})

describe('a Fase', () => {
  it('goes at once when empty, and hands its contents to another Fase otherwise', async () => {
    const user = userEvent.setup()
    const { db, dataSource, phase } = setup()
    const empty = await dataSource.createCycle('DEMO-KARIR', {
      cycle_code: 'KOSONG',
      title: 'Fase Kosong',
      status_code: 'PLANNED',
    })
    const { router } = renderRoute(`${P}/fase/${empty.id}`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Hapus Fase' }))
    let dialog = await screen.findByRole('alertdialog', { name: 'Hapus Fase Kosong?' })
    expect(
      await within(dialog).findByText('Fase ini kosong, jadi langsung dihapus.'),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Fase' }))
    expect(await screen.findByText('Fase Kosong dihapus.')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/fase`))

    const target = await dataSource.createCycle('DEMO-KARIR', {
      cycle_code: 'FASE-2',
      title: 'Fase Kedua',
      status_code: 'PLANNED',
    })
    const casesBefore = db.cases.filter((c) => c.cycleId === phase.id).length
    await router.navigate(`${P}/fase/${phase.id}`)
    await user.click(await screen.findByRole('button', { name: 'Hapus Fase' }))
    dialog = await screen.findByRole('alertdialog', { name: 'Hapus Siklus UAT 1 - 2026?' })
    expect(await within(dialog).findByLabelText(/^Pindahkan Isinya ke/)).toHaveValue(target.id)
    expect(within(dialog).getByText('UAT')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Fase' }))
    expect(
      await screen.findByText('Siklus UAT 1 - 2026 dihapus. Isinya dipindah ke Fase Kedua.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/fase/${target.id}`))
    expect(db.cycles.some((c) => c.id === phase.id)).toBe(false)
    expect(db.cases.filter((c) => c.cycleId === target.id)).toHaveLength(casesBefore)
    expect(db.runs.filter((r) => r.kind !== 'ROUTINE' && r.cycleId === phase.id)).toEqual([])
  })
})

describe('a scenario', () => {
  it('is deleted when never tested, and archived with its results otherwise', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const tried = new Set(
      db.runCases
        .filter((rc) => db.executions.some((e) => e.runCaseId === rc.id))
        .map((rc) => rc.caseId),
    )
    const created = await dataSource.createTestCase('DEMO-KARIR', {
      module_code: 'AUTH',
      title: 'Skenario yang belum diuji',
      expected_result: 'Berhasil',
      case_status: 'READY',
    })
    const fresh = db.cases.find((c) => c.id === created.id && c.projectId === project.id)!
    const { router } = renderRoute(`${P}/test-cases/${fresh.id}`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Hapus' }))
    let dialog = await screen.findByRole('alertdialog', { name: `Hapus ${fresh.case_code}?` })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Permanen' }))
    expect(await screen.findByText(`${fresh.case_code} dihapus.`)).toBeInTheDocument()
    expect(db.cases.some((c) => c.id === fresh.id)).toBe(false)

    const tested = db.cases.find(
      (c) => c.projectId === project.id && c.case_status !== 'ARCHIVED' && tried.has(c.id),
    )!
    await router.navigate(`${P}/test-cases/${tested.id}`)
    await screen.findByRole('heading', { level: 1, name: tested.title })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hapus' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    dialog = await screen.findByRole('alertdialog', { name: 'Skenario Ini Sudah Diuji' })
    await user.click(within(dialog).getByRole('button', { name: 'Arsipkan' }))
    await waitFor(() => expect(tested.case_status).toBe('ARCHIVED'))
  })
})

describe('a problem and its comments', () => {
  it('lets the writer correct and delete a comment, and a manager delete the problem', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const bug = db.defects.find((d) => d.projectId === project.id)!
    await dataSource.addDefectComment('DEMO-KARIR', bug.id, 'Terjadi di HP')
    const { router } = renderRoute(`${P}/bugs/${bug.id}`, { dataSource })

    const written = (await screen.findByText('Terjadi di HP')).closest('li') as HTMLElement
    await user.click(within(written).getByRole('button', { name: 'Ubah Komentar' }))
    const box = within(written).getByLabelText(/^Ubah Komentar/)
    await user.clear(box)
    await user.type(box, 'Terjadi di HP Android')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Komentar disimpan.')).toBeInTheDocument()
    expect(await screen.findByText('Terjadi di HP Android')).toBeInTheDocument()
    expect(within(written).getByText(/· diubah/)).toBeInTheDocument()

    const mine = screen.getByText('Terjadi di HP Android').closest('li') as HTMLElement
    await user.click(within(mine).getByRole('button', { name: 'Hapus Komentar' }))
    let dialog = await screen.findByRole('alertdialog', { name: 'Hapus Komentar Ini?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Komentar' }))
    expect(await screen.findByText('Komentar dihapus.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    dialog = await screen.findByRole('alertdialog', { name: `Hapus ${bug.bug_code}?` })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Masalah' }))
    expect(await screen.findByText(`Masalah ${bug.bug_code} dihapus.`)).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/bugs`))
    expect(db.defects.some((d) => d.id === bug.id)).toBe(false)
  })
})

describe('a recorded result', () => {
  it('is deleted by a manager and the later attempts move up', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const run = db.runs.find((r) => r.run_code === 'RUN-S2-20261109')!
    const rc = db.runCases.find(
      (x) => x.runId === run.id && !db.executions.some((e) => e.runCaseId === x.id),
    )!
    await dataSource.createExecution('DEMO-KARIR', rc.id, { result_status: 'PASSED' }, 'k-1')
    await dataSource.createExecution('DEMO-KARIR', rc.id, { result_status: 'PASSED' }, 'k-2')
    renderRoute(`${P}/runs/${run.id}/cases/${rc.id}`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Hapus Percobaan #1' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus Percobaan #1?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Hasil' }))
    expect(await screen.findByText('Percobaan #1 dihapus.')).toBeInTheDocument()
    const left = db.executions.filter((e) => e.runCaseId === rc.id)
    expect(left.map((e) => [e.attempt_number, e.execution_kind])).toEqual([[1, 'INITIAL']])
  })
})

describe('people', () => {
  it('renames a UAT participant without an account', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const uat = db.runs.find((r) => r.projectId === project.id && r.status_code === 'ACTIVE')!
    renderRoute(`${P}/uat/${uat.id}?tab=peserta`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Ubah Pak Budi' }))
    const form = await screen.findByRole('dialog', { name: 'Ubah Pak Budi' })
    const name = within(form).getByLabelText(/^Nama/)
    await user.clear(name)
    await user.type(name, 'Pak Budi Santoso')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Pak Budi Santoso disimpan.')).toBeInTheDocument()
    expect(db.participants.some((m) => m.name === 'Pak Budi Santoso')).toBe(true)
  })

  it('edits an account and deletes it, keeping its name on its work', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    renderRoute('/admin/users', { dataSource })
    const row = (await screen.findByText('Demo Penguji 1')).closest('li') as HTMLElement
    await user.click(within(row).getByRole('button', { name: 'Ubah' }))
    const form = await screen.findByRole('dialog', { name: 'Ubah Akun Demo Penguji 1' })
    const email = within(form).getByLabelText(/^Email/)
    await user.clear(email)
    await user.type(email, 'penguji.satu@demo.invalid')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Akun Demo Penguji 1 disimpan.')).toBeInTheDocument()
    expect(db.users.find((u) => u.id === '3')?.email).toBe('penguji.satu@demo.invalid')

    await user.click(within(row).getByRole('button', { name: 'Hapus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus Akun Demo Penguji 1?' })
    expect(await within(dialog).findByText(/Akun ini sudah punya pekerjaan/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Akun' }))
    expect(await screen.findByText('Akun Demo Penguji 1 dihapus.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Demo Penguji 1')).toBeNull())
    // Its results still name it.
    expect(db.users.find((u) => u.id === '3')?.display_name).toBe('Demo Penguji 1')
  })
})

describe('a project', () => {
  it('is deleted from its home page by a Super Admin who types its code', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const { router } = renderRoute('/projects/DEMO-LATIH', { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Hapus Proyek' }))
    const dialog = await screen.findByRole('alertdialog', { name: /^Hapus Proyek / })
    const confirm = within(dialog).getByRole('button', { name: 'Hapus Proyek' })
    await user.type(within(dialog).getByLabelText(/^Kode Proyek/), 'SALAH')
    expect(confirm).toBeDisabled()
    expect(within(dialog).getByText('Kode tidak sama.')).toBeInTheDocument()
    await user.clear(within(dialog).getByLabelText(/^Kode Proyek/))
    await user.type(within(dialog).getByLabelText(/^Kode Proyek/), 'demo-latih')
    await user.click(confirm)
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects'))
    expect(db.projects.some((p) => p.project_code === 'DEMO-LATIH')).toBe(false)
  })
})

describe('a scenario group', () => {
  it('is edited and deleted in the project settings; its scenarios stay', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    renderRoute(`${P}/settings`, { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Ubah Autentikasi Pengguna' }))
    const form = await screen.findByRole('dialog', {
      name: 'Ubah Kelompok Skenario Autentikasi Pengguna',
    })
    const name = within(form).getByLabelText(/^Nama/)
    await user.clear(name)
    await user.type(name, 'Masuk dan Keluar')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(
      await screen.findByText('Kelompok skenario Masuk dan Keluar disimpan.'),
    ).toBeInTheDocument()

    const before = db.cases.filter((c) => c.projectId === project.id).length
    await user.click(await screen.findByRole('button', { name: 'Hapus Masuk dan Keluar' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus Masuk dan Keluar?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hapus Kelompok' }))
    expect(await screen.findByText('Masuk dan Keluar dihapus.')).toBeInTheDocument()
    expect(db.cases.filter((c) => c.projectId === project.id)).toHaveLength(before)
  })
})
