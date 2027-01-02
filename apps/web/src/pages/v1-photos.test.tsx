import type { EvidenceThumb } from '@testboard/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Photos where people look (ADR 0034): the owner opened a tested Fase and saw no sign of the
 * evidence. Every page that shows a result now shows its photos too, and Foto & Bukti can be
 * narrowed to one Fase, Fitur or UAT.
 */
const P = '/projects/DEMO-KARIR'
const MAIN = 'DEMO-KARIR'

function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const fase = db.cycles.find((c) => c.title === 'Siklus UAT 1 - 2026')!
  return { db, dataSource, fase }
}

const photosOf = (files: EvidenceThumb[]) => files.filter((f) => f.evidence_type === 'SCREENSHOT')
const totalOf = (rows: { evidence: EvidenceThumb[] }[]) =>
  rows.reduce((sum, row) => sum + photosOf(row.evidence).length, 0)

describe('the photos of a Fase', () => {
  it('shows one tile per tested scenario, tested last first, and opens them large', async () => {
    const user = userEvent.setup()
    const { dataSource, fase } = setup()
    const tested = await dataSource.listTestCases(MAIN, {
      cycle: fase.id,
      photos: true,
      sort: '-tested_at',
      page_size: 100,
    })
    renderRoute(`${P}/fase/${fase.id}`, { dataSource })

    const heading = `Foto Bukti (${totalOf(tested.data)})`
    expect(await screen.findByRole('heading', { name: heading })).toBeVisible()
    const strip = await screen.findByRole('list', { name: 'Foto Bukti' })
    const tiles = within(strip).getAllByRole('listitem')
    expect(tiles.map((tile) => within(tile).getByRole('link').textContent)).toEqual(
      tested.data.slice(0, 12).map((row) => row.case_code),
    )
    expect(screen.getByRole('link', { name: 'Lihat Semua Foto' })).toHaveAttribute(
      'href',
      `${P}/evidence?cycle=${fase.id}&usage=result`,
    )

    // A scenario with more than one photo: the arrows stay inside that scenario.
    const at = tested.data.findIndex((row) => photosOf(row.evidence).length > 1)
    expect(at).toBeGreaterThanOrEqual(0)
    const row = tested.data[at]!
    const count = photosOf(row.evidence).length
    await user.click(
      within(tiles[at]!).getByRole('button', { name: `Lihat ${count} Foto ${row.case_code}` }),
    )
    const viewer = within(await screen.findByRole('dialog'))
    expect(viewer.getByText(`1 dari ${count}`)).toBeVisible()
    await user.click(viewer.getByRole('button', { name: 'Berikutnya' }))
    expect(viewer.getByText(`2 dari ${count}`)).toBeVisible()
    expect(viewer.getByRole('link', { name: `Buka ${row.case_code}` })).toHaveAttribute(
      'href',
      `${P}/test-cases/${row.id}`,
    )
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('says how many photos each Fitur has, and the Fitur links to exactly those', async () => {
    const { dataSource, fase } = setup()
    const tree = await dataSource.getPhaseTree(MAIN)
    const phase = tree.phases.find((p) => p.id === fase.id)!
    const feature = phase.features.find((f) => f.photos > 0)!
    expect(phase.photos).toBe(phase.features.reduce((sum, f) => sum + f.photos, 0))

    const { router } = renderRoute(`${P}/fase/${fase.id}`, { dataSource })
    const folders = within(await screen.findByRole('main'))
    const folder = (await folders.findByRole('link', { name: feature.module.name })).closest('li')
    expect(folder).toHaveTextContent(`${feature.photos} foto`)

    await router.navigate(`${P}/fase/${fase.id}/fitur/${feature.module.id}`)
    const all = await screen.findByRole('link', { name: `Lihat Semua Foto (${feature.photos})` })
    expect(all).toHaveAttribute(
      'href',
      `${P}/evidence?cycle=${fase.id}&module=${feature.module.id}&usage=result`,
    )
    const listed = await dataSource.listFiles(MAIN, {
      cycle: fase.id,
      module: feature.module.id,
      used: 'result',
      type: 'SCREENSHOT',
      page_size: 100,
    })
    expect(listed.total).toBe(feature.photos)
  })
})

describe('the photos of one scenario', () => {
  it('opens from the list of scenarios without leaving the list', async () => {
    const user = userEvent.setup()
    const { dataSource, fase } = setup()
    const { router } = renderRoute(`${P}/test-cases?cycle=${fase.id}`, { dataSource })
    const table = within(await screen.findByRole('table'))
    expect(table.getByRole('columnheader', { name: 'Foto' })).toBeInTheDocument()
    const [first] = table.getAllByRole('button', { name: /^Lihat \d+ Foto UAT-/ })
    await user.click(first!)
    expect(await screen.findByRole('dialog')).toBeVisible()
    expect(router.state.location.pathname).toBe(`${P}/test-cases`)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('shows on the scenario right under its last result, and under every earlier one', async () => {
    const user = userEvent.setup()
    const { dataSource, fase } = setup()
    const tested = await dataSource.listTestCases(MAIN, {
      cycle: fase.id,
      photos: true,
      page_size: 100,
    })
    let detail = await dataSource.getTestCase(MAIN, tested.data[0]!.id)
    for (const row of tested.data) {
      detail = await dataSource.getTestCase(MAIN, row.id)
      if (detail.results.length > 1 && photosOf(detail.results[0]!.files).length > 0) break
    }
    expect(detail.results.length).toBeGreaterThan(1)
    renderRoute(`${P}/test-cases/${detail.id}`, { dataSource })

    const heading = await screen.findByRole('heading', { name: 'Hasil Terakhir' })
    const latest = within(heading.closest('section') as HTMLElement)
    expect(latest.getAllByRole('button', { name: /^Lihat .+\.png$/ })).toHaveLength(
      photosOf(detail.results[0]!.files).length,
    )

    await user.click(
      latest.getByRole('button', { name: `Lihat Semua Hasil (${detail.results.length})` }),
    )
    const photos = detail.results.reduce((sum, r) => sum + photosOf(r.files).length, 0)
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^Lihat .+\.png$/ })).toHaveLength(photos),
    )
  })
})

describe('the photos of a UAT and of Bug Reporting', () => {
  it('shows what was recorded in that UAT only', async () => {
    const { db, dataSource } = setup()
    const run = db.runs.find((r) => r.name === 'UAT Sprint 1')!
    const detail = await dataSource.getRun(MAIN, run.id)
    const photos = totalOf(detail.run_cases)
    expect(photos).toBeGreaterThan(0)
    renderRoute(`${P}/uat/${run.id}`, { dataSource })

    expect(await screen.findByRole('heading', { name: `Foto Bukti (${photos})` })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Lihat Semua Foto' })).toHaveAttribute(
      'href',
      `${P}/evidence?run=${run.id}&usage=result`,
    )
    const listed = await dataSource.listFiles(MAIN, {
      run: run.id,
      used: 'result',
      type: 'SCREENSHOT',
      page_size: 100,
    })
    expect(listed.total).toBe(photos)
  })

  it('shows the photos of a problem in the list', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    renderRoute(`${P}/bugs`, { dataSource })
    const table = within(await screen.findByRole('table'))
    expect(table.getByRole('columnheader', { name: 'Foto' })).toBeInTheDocument()
    const [first] = table.getAllByRole('button', { name: /^Lihat \d+ Foto BUG-/ })
    await user.click(first!)
    expect(await screen.findByRole('dialog')).toBeVisible()
  })
})

describe('Foto & Bukti', () => {
  it('can be narrowed to where a photo belongs', async () => {
    const user = userEvent.setup()
    const { dataSource, fase } = setup()
    const { router } = renderRoute(`${P}/evidence?cycle=${fase.id}&usage=result`, { dataSource })
    const inFase = await dataSource.listFiles(MAIN, { cycle: fase.id, used: 'result' })
    expect(await screen.findByText(new RegExp(`dari ${inFase.total}$`))).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Dipakai di' })).toHaveDisplayValue('Hasil Uji')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Dipakai di' }), 'Masalah')
    const problems = await dataSource.listFiles(MAIN, { cycle: fase.id, used: 'problem' })
    expect(await screen.findByText(new RegExp(`dari ${problems.total}$`))).toBeInTheDocument()
    expect(new URLSearchParams(router.state.location.search).get('usage')).toBe('problem')

    await user.click(screen.getByRole('button', { name: 'Hapus Filter' }))
    expect(router.state.location.search).toBe('')
  })

  it('shows the photos first; the upload box opens from its button', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    renderRoute(`${P}/evidence`, { dataSource })
    const open = await screen.findByRole('button', { name: 'Unggah File' })
    expect(open).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('heading', { name: 'Unggah File' })).toBeNull()
    await user.click(open)
    expect(open).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: 'Unggah File' })).toBeVisible()
  })
})
