import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Bulk actions on Semua Fase (ADR 0032, owner's request of 1 Jan 2027): tick several Fase,
 * change their status together, delete them with their contents moved first, and add many
 * from rows copied out of Excel, with a preview before anything is added.
 */
const P = '/projects/DEMO-KARIR'

function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const phase = db.cycles.find((c) => c.projectId === project.id)!
  return { db, dataSource, project, phase }
}

async function twoMore(dataSource: ReturnType<typeof setup>['dataSource']) {
  for (const [cycle_code, title] of [
    ['FASE-2', 'Fase Kedua'],
    ['FASE-3', 'Fase Ketiga'],
  ] as const) {
    await dataSource.createCycle('DEMO-KARIR', { cycle_code, title, status_code: 'PLANNED' })
  }
}

describe('Semua Fase in bulk', () => {
  it('changes the status of the ticked Fase together and reports it', async () => {
    const { db, dataSource, project } = setup()
    await twoMore(dataSource)
    const user = userEvent.setup()
    renderRoute(`${P}/fase`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Fase Kedua' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Fase Ketiga' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox'), 'COMPLETED')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    expect(await screen.findByText('2 diubah')).toBeInTheDocument()
    const statuses = db.cycles
      .filter((c) => c.projectId === project.id && c.cycle_code.startsWith('FASE-'))
      .map((c) => c.status_code)
    expect(statuses).toEqual(['COMPLETED', 'COMPLETED'])
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('checks first, names what moves, and moves the contents before deleting', async () => {
    const { db, dataSource, project, phase } = setup()
    await twoMore(dataSource)
    const user = userEvent.setup()
    renderRoute(`${P}/fase`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: `Pilih ${phase.title}` }))
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Fase?' })
    // Nothing is deleted while the dialog checks; the first remaining Fase receives the contents.
    expect(within(dialog).getByRole('combobox', { name: /Fase Tujuan/ })).toHaveDisplayValue(
      'Fase Kedua',
    )
    expect(await within(dialog).findByText(/UAT ikut pindah/)).toBeInTheDocument()
    expect(db.cycles.some((c) => c.id === phase.id)).toBe(true)
    // Without a Fase, a Fase with UATs is skipped, with the reason.
    await user.selectOptions(within(dialog).getByRole('combobox'), 'none')
    expect(await within(dialog).findByText(/punya UAT, jadi butuh Fase tujuan/)).toBeInTheDocument()
    // Nothing can go, so the button is plain "Hapus" (not "Hapus 0") and cannot be pressed.
    expect(within(dialog).getByRole('button', { name: 'Hapus' })).toBeDisabled()
    await user.selectOptions(within(dialog).getByRole('combobox'), 'Fase Kedua')
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    expect(db.cycles.some((c) => c.id === phase.id)).toBe(false)
    const second = db.cycles.find((c) => c.cycle_code === 'FASE-2')!
    const uats = db.runs.filter((r) => r.projectId === project.id && r.kind !== 'ROUTINE')
    expect(uats.length).toBeGreaterThan(0)
    expect(uats.every((r) => r.cycleId === second.id)).toBe(true)
  })

  it('adds many Fase from pasted rows after a preview', async () => {
    const { db, dataSource, project } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/fase?baru=1`, { dataSource })
    await user.click(await screen.findByRole('tab', { name: 'Banyak Sekaligus' }))
    const rows = ['FASE-7\tFase Tujuh\tBerjalan', 'FASE-7\tKembar', 'FASE-8\t'].join('\n')
    await user.click(screen.getByRole('textbox', { name: 'Baris dari Excel' }))
    await user.paste(rows)
    await user.click(screen.getByRole('button', { name: 'Periksa' }))
    expect(await screen.findByText('1 siap · 2 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/sama dengan baris lain di atasnya/)).toBeInTheDocument()
    expect(screen.getByText(/Nama Fase wajib diisi/)).toBeInTheDocument()
    expect(db.cycles.some((c) => c.cycle_code === 'FASE-7')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Tambah 1' }))
    await waitFor(() =>
      expect(
        db.cycles.find((c) => c.projectId === project.id && c.cycle_code === 'FASE-7')?.status_code,
      ).toBe('ACTIVE'),
    )
    expect(await screen.findByText('1 ditambahkan · 2 dilewati')).toBeInTheDocument()
  })
})
