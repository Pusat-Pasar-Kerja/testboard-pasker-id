import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Bulk actions on Semua UAT, Peserta UAT and Meja (ADR 0032, owner's request of 1 Jan 2027):
 * tick several, change them together or take them away with the check first, and add many
 * UATs from rows copied out of Excel, with a preview before anything is added.
 */
const P = '/projects/DEMO-KARIR'

function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const phase = db.cycles.find((c) => c.projectId === project.id)!
  const uat = (name: string) => db.runs.find((r) => r.projectId === project.id && r.name === name)!
  // The workshop UAT of the demo: its groups are the table cards Meja 1, 2 and 3.
  const workshop = db.runs.find((r) => r.projectId === project.id && r.status_code === 'ACTIVE')!
  return { db, dataSource, project, phase, uat, workshop }
}

describe('Semua UAT in bulk', () => {
  it('changes the status of the ticked UATs together and reports it', async () => {
    const { dataSource, uat } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/uat`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih UAT Sprint 1' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Regresi Rilis 1.1' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Status' }), 'ACTIVE')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    expect(await screen.findByText('2 diubah')).toBeInTheDocument()
    expect([uat('UAT Sprint 1').status_code, uat('Regresi Rilis 1.1').status_code]).toEqual([
      'ACTIVE',
      'ACTIVE',
    ])
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('skips a move the rules refuse, with the reason, and counts a UAT already so', async () => {
    const { dataSource, uat } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/uat`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Semua' }))
    const bar = screen.getByRole('region', { name: '3 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Status' }), 'COMPLETED')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 3' }))
    // Sprint 2 was running, Sprint 1 was already done, the planned one cannot skip a step.
    expect(await screen.findByText('1 diubah · 1 sudah sesuai · 1 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/status sekarang tidak bisa langsung pindah/)).toBeInTheDocument()
    expect(uat('UAT Sprint 2').status_code).toBe('COMPLETED')
    expect(uat('Regresi Rilis 1.1').status_code).toBe('PLANNED')
  })

  it('checks first, then deletes the UAT and keeps its results as Tanpa UAT', async () => {
    const { db, dataSource, project, phase, uat } = setup()
    const sprint = uat('UAT Sprint 1')
    const runCases = new Set(db.runCases.filter((rc) => rc.runId === sprint.id).map((rc) => rc.id))
    // By id: the demo's check puts back copies of its data afterwards.
    const results = db.executions.filter((e) => runCases.has(e.runCaseId)).map((e) => e.id)
    expect(results.length).toBeGreaterThan(0)
    const user = userEvent.setup()
    renderRoute(`${P}/uat`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih UAT Sprint 1' }))
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 UAT?' })
    // The check names what moves before anything is deleted: the results, not the scenarios.
    expect(
      await within(dialog).findByText(
        `${results.length} hasil uji pindah ke Tanpa UAT di skenarionya; tidak ada yang hilang.`,
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText(/skenario ikut pindah/)).not.toBeInTheDocument()
    expect(db.runs.some((r) => r.id === sprint.id)).toBe(true)
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    expect(db.runs.some((r) => r.id === sprint.id)).toBe(false)
    const routine = db.runs.find(
      (r) => r.projectId === project.id && r.kind === 'ROUTINE' && r.cycleId === phase.id,
    )!
    // Every result is still there, now on its scenario under Tanpa UAT.
    const runOf = (executionId: string) => {
      const runCaseId = db.executions.find((e) => e.id === executionId)?.runCaseId
      return db.runCases.find((rc) => rc.id === runCaseId)?.runId
    }
    expect(results.map(runOf)).toEqual(results.map(() => routine.id))
    await waitFor(() =>
      expect(
        screen.queryByRole('checkbox', { name: 'Pilih UAT Sprint 1' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('adds many UATs from pasted rows after a preview', async () => {
    const { db, dataSource, project, phase } = setup()
    const [first, second] = db.modules.filter((m) => m.projectId === project.id)
    const user = userEvent.setup()
    const { router } = renderRoute(`${P}/uat/baru`, { dataSource })
    await user.click(await screen.findByRole('tab', { name: 'Banyak Sekaligus' }))
    const rows = [
      `UAT Massal Satu\t${phase.cycle_code}\t${first!.module_code}`,
      `UAT Massal Dua\t${phase.cycle_code}\t${first!.module_code}, ${second!.module_code}\t2027-02-10 09:00\t2027-02-11 16:00`,
      `UAT Salah Fase\tFASE-TIDAK-ADA\t${first!.module_code}`,
    ].join('\n')
    await user.click(screen.getByRole('textbox', { name: 'Baris dari Excel' }))
    await user.paste(rows)
    await user.click(screen.getByRole('button', { name: 'Periksa' }))
    expect(await screen.findByText('2 siap · 1 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/Kode Fase tidak ditemukan/)).toBeInTheDocument()
    expect(db.runs.some((r) => r.name.startsWith('UAT Massal'))).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Tambah 2' }))
    expect(await screen.findByText('2 ditambahkan · 1 dilewati')).toBeInTheDocument()
    // Back on the list, where the new UATs are.
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/uat`))
    expect(
      await screen.findByRole('checkbox', { name: 'Pilih UAT Massal Dua' }),
    ).toBeInTheDocument()
    const added = db.runs.find((r) => r.name === 'UAT Massal Dua')!
    expect(added).toMatchObject({ cycleId: phase.id, status_code: 'PLANNED' })
    const features = db.uatFeatures.filter((f) => f.runId === added.id).map((f) => f.moduleId)
    expect(features.sort()).toEqual([first!.id, second!.id].sort())
    expect(db.runs.some((r) => r.name === 'UAT Salah Fase')).toBe(false)
  })

  it('shows no checkboxes to a Pengguna, who cannot change UATs', async () => {
    const db = createMockDb()
    // A Pengguna of the demo project, taking part in its workshop UAT.
    db.currentUserId = '3'
    const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: false })
    const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
    const workshop = db.runs.find((r) => r.projectId === project.id && r.status_code === 'ACTIVE')!
    renderRoute(`${P}/uat`, { dataSource })
    expect(await screen.findByRole('heading', { level: 1, name: 'UAT Saya' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: workshop.name })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})

describe('Peserta UAT in bulk', () => {
  it('moves the ticked people into one group, and out of every group', async () => {
    const { db, dataSource, workshop } = setup()
    const meja2 = db.tables.find((t) => t.runId === workshop.id && t.name === 'Meja 2')!
    const person = (name: string) =>
      db.participants.find((p) => p.runId === workshop.id && p.name === name)!
    const user = userEvent.setup()
    renderRoute(`${P}/uat/${workshop.id}?tab=peserta`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Pak Budi' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Bu Ani' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Pak Joko' }))
    let bar = screen.getByRole('region', { name: '3 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Kelompok' }), 'Meja 2')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 3' }))
    // Pak Joko already sat at Meja 2.
    expect(await screen.findByText('2 diubah · 1 sudah sesuai')).toBeInTheDocument()
    expect(['Pak Budi', 'Bu Ani', 'Pak Joko'].map((name) => person(name).tableId)).toEqual([
      meja2.id,
      meja2.id,
      meja2.id,
    ])
    await waitFor(() =>
      expect(screen.getByLabelText('Kelompok Pak Budi')).toHaveDisplayValue('Meja 2'),
    )

    await user.click(screen.getByRole('checkbox', { name: 'Pilih Pak Budi' }))
    bar = screen.getByRole('region', { name: '1 dipilih' })
    // The same words as each person's own group choice.
    await user.selectOptions(
      within(bar).getByRole('combobox', { name: 'Kelompok' }),
      'Belum Masuk Kelompok',
    )
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 1' }))
    expect(await screen.findByText('1 diubah')).toBeInTheDocument()
    expect(person('Pak Budi').tableId).toBeNull()
  })

  it('takes the ticked people out of the UAT after the check', async () => {
    const { db, dataSource, workshop } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/uat/${workshop.id}?tab=peserta`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Bu Sri' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Bu Rina' }))
    // Taken out, as with each person's own Keluarkan: results and accounts stay.
    await user.click(screen.getByRole('button', { name: 'Keluarkan Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Keluarkan 2 Peserta dari UAT Ini?',
    })
    expect(await within(dialog).findByText('2 akan dikeluarkan.')).toBeInTheDocument()
    expect(within(dialog).getByText(/akunnya tidak dihapus/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Keluarkan 2' }))
    expect(await screen.findByText('2 dikeluarkan')).toBeInTheDocument()
    const left = db.participants.filter((p) => p.runId === workshop.id).map((p) => p.name)
    expect(left).not.toContain('Bu Sri')
    expect(left).not.toContain('Bu Rina')
    expect(left).toContain('Pak Budi')
  })
})

describe('Meja in bulk', () => {
  it('blocks the cards of two tables together', async () => {
    const { db, dataSource, workshop } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/uat/${workshop.id}?tab=kelompok`, { dataSource })
    const first = await screen.findByRole('checkbox', { name: 'Pilih Meja 1' })
    const second = screen.getByRole('checkbox', { name: 'Pilih Meja 2' })
    await user.click(first)
    await user.click(second)
    // A ticked card is marked as such.
    expect(first.closest('li')).toHaveClass('border-brand-500')
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    // The words of each card's own button, and its question first: the devices sign out.
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Kartu' }), 'Nonaktifkan')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Nonaktifkan 2 Meja?' })
    expect(within(ask).getByText(/semua perangkat meja itu keluar/)).toBeInTheDocument()
    expect(db.tables.some((t) => t.runId === workshop.id && t.revokedAt !== null)).toBe(false)
    await user.click(within(ask).getByRole('button', { name: 'Nonaktifkan' }))
    expect(await screen.findByText('2 diubah')).toBeInTheDocument()
    const blocked = db.tables
      .filter((t) => t.runId === workshop.id && t.revokedAt !== null)
      .map((t) => t.name)
    expect(blocked.sort()).toEqual(['Meja 1', 'Meja 2'])
    const card = (name: string) =>
      screen.getByRole('checkbox', { name: `Pilih ${name}` }).closest('li') as HTMLElement
    await waitFor(() => expect(within(card('Meja 1')).getByText('Nonaktif')).toBeInTheDocument())
    expect(within(card('Meja 2')).getByText('Nonaktif')).toBeInTheDocument()
    expect(within(card('Meja 3')).getByText('Aktif')).toBeInTheDocument()
  })

  it('deletes a table that never answered after the check', async () => {
    const { db, dataSource, workshop } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/uat/${workshop.id}?tab=kelompok`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Meja 3' }))
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Meja?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText(/belum pernah menjawab/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    expect(db.tables.some((t) => t.runId === workshop.id && t.name === 'Meja 3')).toBe(false)
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Pilih Meja 3' })).not.toBeInTheDocument(),
    )
  })
})
