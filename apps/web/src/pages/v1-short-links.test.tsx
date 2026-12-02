import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Short links for everything that is shared (ADR 0026), and deleting a UAT whose results move
 * to "Tanpa UAT" (owner's choice, 2 Dec 2026), in the demo data.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const uat = db.runs.find((r) => r.status_code === 'ACTIVE' && r.kind !== 'ROUTINE')!
  return { db, dataSource, project, uat }
}

describe('opening a short link', () => {
  it('opens a public UAT from any spelling of its code', async () => {
    const { db, dataSource, project, uat } = setup()
    db.shortLinks.push({
      code: 'K7QM',
      kind: 'UAT',
      projectId: project.id,
      targetId: uat.id,
      targetKey: '',
    })
    const { router } = renderRoute('/k7qm', { dataSource })
    await waitFor(() => expect(router.state.location.pathname).toBe(`/publik/uat/${uat.id}`))
  })

  it('opens the table page with the card code, and stops for a replaced card', async () => {
    const { db, dataSource, project, uat } = setup()
    const table = db.tables.find((t) => t.runId === uat.id)!
    db.shortLinks.push({
      code: 'M3JA',
      kind: 'TABLE',
      projectId: project.id,
      targetId: table.id,
      targetKey: table.code,
    })
    const { router } = renderRoute('/M3JA', { dataSource })
    await waitFor(() => expect(router.state.location.pathname).toBe('/meja'))
    expect(router.state.location.hash).toBe(`#${table.code}`)

    table.code = '999888'
    renderRoute('/M3JA', { dataSource })
    expect(await screen.findByText('Kartu Ini Tidak Berlaku Lagi')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ke Halaman Depan' })).toHaveAttribute(
      'href',
      '/publik',
    )
  })

  it('says so when a code is unknown, and treats other words as missing pages', async () => {
    const { dataSource } = setup()
    renderRoute('/ZZ22', { dataSource })
    expect(await screen.findByText('Tautan Tidak Ditemukan')).toBeInTheDocument()
    renderRoute('/bukan-halaman', { dataSource })
    expect(await screen.findByText(/tidak ditemukan/i)).toBeInTheDocument()
  })

  it('sends a short activation or reset link to the reset page', async () => {
    const { dataSource } = setup()
    const check = vi.spyOn(dataSource, 'checkResetLink')
    const { router } = renderRoute('/#k7qmx2p9ab', { dataSource })
    await waitFor(() => expect(router.state.location.pathname).toBe('/reset-password'))
    // The reset page reads the code, then takes it out of the address bar.
    await waitFor(() => expect(check).toHaveBeenCalledWith('K7QMX2P9AB'))
    expect(router.state.location.hash).toBe('')
  })
})

describe('sharing', () => {
  it('gives the public problem list a short link with a QR code', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    renderRoute('/projects/DEMO-KARIR/bugs?tab=publik', { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Buat Tautan Pendek' }))
    const code = await waitFor(() => {
      const link = db.shortLinks.find((l) => l.kind === 'BUGS' && l.targetId === project.id)
      expect(link).toBeDefined()
      return link!.code
    })
    expect(await screen.findByText(new RegExp(`/${code}$`))).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: `QR Laporan Masalah ${project.name}` }),
    ).toBeInTheDocument()
  })

  it('prints table cards with their own short link', async () => {
    const { db, dataSource, uat } = setup()
    renderRoute(`/cetak/kartu/DEMO-KARIR/${uat.id}`, { dataSource })
    expect(
      await screen.findAllByText(/^Atau ketik .+\/[A-HJ-KM-NP-Z2-9]{4} di browser HP\.$/),
    ).not.toHaveLength(0)
    const links = db.shortLinks.filter((l) => l.kind === 'TABLE')
    expect(links.length).toBe(db.tables.filter((t) => t.runId === uat.id).length)
    expect(screen.getAllByText('Kode Meja').length).toBe(links.length)
  })

  it('starts every short link from a shorter domain once a Super Admin sets one', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, uat } = setup()
    db.shortLinks.push({
      code: 'K7QM',
      kind: 'UAT',
      projectId: project.id,
      targetId: uat.id,
      targetKey: '',
    })
    renderRoute('/admin/settings', { dataSource })
    const base = await screen.findByLabelText(/^Alamat Tautan Pendek/)
    await user.type(base, 'bukan alamat')
    await user.click(screen.getByRole('button', { name: 'Simpan Pengaturan' }))
    expect(await screen.findByText('Periksa kembali isian yang ditandai.')).toBeInTheDocument()
    await user.clear(base)
    await user.type(base, 'https://contoh.id/')
    await user.click(screen.getByRole('button', { name: 'Simpan Pengaturan' }))
    expect(await screen.findByText('Pengaturan situs disimpan.')).toBeInTheDocument()

    renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}?tab=publik`, { dataSource })
    expect(await screen.findByText('contoh.id/K7QM')).toBeInTheDocument()
  })
})

describe('deleting a UAT', () => {
  it('asks first, then keeps the results under "Tanpa UAT"', async () => {
    const user = userEvent.setup()
    const { db, dataSource, uat } = setup()
    const runCaseIds = new Set(db.runCases.filter((rc) => rc.runId === uat.id).map((rc) => rc.id))
    const results = db.executions.filter((e) => runCaseIds.has(e.runCaseId))
    expect(results.length).toBeGreaterThan(0)
    const { router } = renderRoute(`/projects/DEMO-KARIR/uat/${uat.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Hapus UAT' }))
    const dialog = await screen.findByRole('alertdialog', { name: `Hapus ${uat.name}?` })
    expect(dialog).toHaveTextContent('tetap disimpan sebagai "Tanpa UAT"')
    await user.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(db.runs.some((r) => r.id === uat.id)).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Hapus UAT' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Hapus UAT' }),
    )
    expect(
      await screen.findByText(
        `${uat.name} dihapus. ${results.length} hasil uji dipindah ke Tanpa UAT.`,
      ),
    ).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/DEMO-KARIR/uat'))
    expect(db.runs.some((r) => r.id === uat.id)).toBe(false)
    // Every result still exists, now in a "Tanpa UAT" run of its Fase.
    for (const result of results) {
      const runCase = db.runCases.find((rc) => rc.id === result.runCaseId)
      const run = db.runs.find((r) => r.id === runCase?.runId)
      expect(run?.kind).toBe('ROUTINE')
    }
  })
})
