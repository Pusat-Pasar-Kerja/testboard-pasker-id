import { devPercent } from '@testboard/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { todayInJakarta } from '../lib/development'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Pengembangan (ADR 0029, owner's request of 30 Dec 2026): the rows of the team's progress
 * workbook head the features of any Fase; the group sits in the left menu above Fase.
 */
const P = '/projects/DEMO-KARIR'

function setup({ superAdmin = true, userId }: { superAdmin?: boolean; userId?: string } = {}) {
  const db = createMockDb()
  if (userId) db.currentUserId = userId
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  const byCode = (code: string) =>
    db.devItems.find((i) => i.projectId === project.id && i.code === code)!
  return { db, dataSource, project, byCode }
}

/**
 * The left menu, once the page has loaded. Browsers read a count as "<label> <n> modul"; the
 * test DOM has no layout, so it joins the parts without spaces.
 */
const menu = () => screen.findByRole('navigation', { name: 'Navigasi Utama' })
const counted = (label: string, n: number) => new RegExp(`^${label}\\s*${n}\\s*modul$`)
const tableRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)

describe('the Pengembangan list', () => {
  it('shows the workbook rows, grouped by Phase in the left menu above Fase', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const total = db.devItems.filter((i) => i.projectId === project.id).length
    renderRoute(`${P}/pengembangan`, { dataSource })

    expect(await screen.findByRole('heading', { level: 1, name: 'Pengembangan' })).toBeVisible()
    expect(await screen.findByRole('link', { name: 'DEMO-DEV-001' })).toBeInTheDocument()
    expect(tableRows()).toHaveLength(total)

    const nav = within(await menu())
    const all = await nav.findByRole('link', { name: counted('Semua Modul', total) })
    const phases = nav.getByRole('link', { name: /^Semua Fase/ })
    expect(all.compareDocumentPosition(phases) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const folders = nav.getByRole('list', { name: 'Fase Pengembangan' })
    expect(within(folders).getByRole('link', { name: counted('Fase 2', 5) })).toBeInTheDocument()

    // The Phase chips filter the table and the summary tiles.
    const chips = screen.getByRole('group', { name: 'Fase' })
    await user.click(within(chips).getByRole('button', { name: /^Fase 2/ }))
    await waitFor(() => expect(tableRows()).toHaveLength(5))
    expect(within(chips).getByRole('button', { name: /^Fase 2/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('shows QA % and UAT % from the linked features once they have results', async () => {
    const { dataSource, byCode } = setup()
    const item = await dataSource.getDevItem('DEMO-KARIR', byCode('DEMO-DEV-001').id)
    const uat = devPercent(item, 'uat')
    const qa = devPercent(item, 'qa')
    expect(uat.auto).toBe(true)
    expect(qa).toMatchObject({ auto: false, value: 100 })
    renderRoute(`${P}/pengembangan/${item.id}`, { dataSource })

    const tiles = await screen.findByRole('list', { name: 'Persentase' })
    const uatTile = within(tiles).getByText('UAT %').closest('li') as HTMLElement
    expect(within(uatTile).getByText(`${uat.value}%`)).toBeInTheDocument()
    expect(within(uatTile).getByText('Otomatis')).toBeInTheDocument()
    expect(
      within(uatTile).getByText(`${uat.passed} dari ${uat.total} skenario sesuai`),
    ).toBeInTheDocument()
    const qaTile = within(tiles).getByText('QA %').closest('li') as HTMLElement
    expect(within(qaTile).getByText('Diisi Tim')).toBeInTheDocument()
    expect(within(qaTile).getByText('Diisi tim; belum ada hasil uji untuk dihitung.')).toBeVisible()
  })

  it('speaks English too', async () => {
    const dataSource = createMockDataSource({ latencyMs: 0 })
    await dataSource.updateProfile({ preferred_locale: 'en' })
    renderRoute(`${P}/pengembangan`, { dataSource, locale: 'en' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Development' })).toBeVisible()
    const nav = await screen.findByRole('navigation', { name: 'Main Navigation' })
    expect(await within(nav).findByRole('link', { name: /^All Modules/ })).toBeInTheDocument()
    expect(await screen.findByRole('columnheader', { name: 'Module/Feature' })).toBeVisible()
  })
})

describe('an Admin manages the modules', () => {
  it('adds one from the plus in the menu, then lands on its page', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    await user.click(await within(await menu()).findByRole('link', { name: 'Tambah Modul' }))
    const form = await screen.findByRole('dialog', { name: 'Tambah Modul Pengembangan' })
    expect(within(form).getByLabelText(/^ID/)).toHaveValue('DEMO-DEV-011')
    await user.type(within(form).getByLabelText(/^Modul\/Fitur/), 'Kalender Bursa Kerja')
    await user.type(within(form).getByLabelText(/^Fase Pengembangan/), 'Fase 4')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText('DEMO-DEV-011 ditambahkan.')).toBeInTheDocument()
    const added = db.devItems.find((i) => i.code === 'DEMO-DEV-011')!
    expect(added).toMatchObject({
      title: 'Kalender Bursa Kerja',
      phase_label: 'Fase 4',
      stage: 'BACKLOG',
      status: 'TODO',
      last_update_on: todayInJakarta(),
    })
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/pengembangan/${added.id}`),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Kalender Bursa Kerja' }),
    ).toBeVisible()
    expect(
      await within(await menu()).findByRole('link', { name: counted('Fase 4', 1) }),
    ).toBeInTheDocument()

    // Going back shows the list, not the form again.
    await router.navigate(-1)
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/pengembangan`))
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('refuses a code that is already used', async () => {
    const user = userEvent.setup()
    renderRoute(`${P}/pengembangan?baru=1`)
    const form = await screen.findByRole('dialog', { name: 'Tambah Modul Pengembangan' })
    const code = within(form).getByLabelText(/^ID/)
    await user.clear(code)
    await user.type(code, 'demo-dev-001')
    await user.type(within(form).getByLabelText(/^Modul\/Fitur/), 'Duplikat')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await within(form).findByText('Sudah dipakai')).toBeInTheDocument()
    expect(within(form).getByLabelText(/^ID/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('edits one, links its features, and deletes it while the features stay', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, byCode } = setup()
    const item = byCode('DEMO-DEV-004')
    item.last_update_on = '2026-11-20'
    const { router } = renderRoute(`${P}/pengembangan/${item.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Ubah' }))
    const form = await screen.findByRole('dialog', { name: 'Ubah DEMO-DEV-004' })
    expect(within(form).getByLabelText(/^Update Terakhir/)).toHaveValue(todayInJakarta())
    await user.selectOptions(within(form).getByLabelText(/^Status/), 'Tahap UAT')
    await user.type(within(form).getByLabelText(/^Tindak Lanjut/), 'Siapkan UAT bersama.')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('DEMO-DEV-004 disimpan.')).toBeInTheDocument()
    expect(item).toMatchObject({
      status: 'UAT',
      follow_up: 'Siapkan UAT bersama.',
      last_update_on: todayInJakarta(),
    })

    await user.click(screen.getByRole('button', { name: 'Atur Fitur' }))
    const pick = await screen.findByRole('dialog', { name: 'Atur Fitur untuk DEMO-DEV-004' })
    expect(await within(pick).findByRole('checkbox', { name: /^Konsol Admin/ })).toBeChecked()
    await user.type(within(pick).getByRole('searchbox', { name: 'Cari' }), 'lamar')
    await user.click(within(pick).getByRole('checkbox', { name: /^Lamaran/ }))
    expect(within(pick).getByText('2 fitur dipilih')).toBeInTheDocument()
    await user.click(within(pick).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Fitur untuk DEMO-DEV-004 disimpan.')).toBeInTheDocument()
    const linked = db.devItemFeatures.filter((l) => l.itemId === item.id).map((l) => l.moduleId)
    const lamaran = db.modules.find((m) => m.projectId === project.id && m.module_code === 'LAMAR')!
    expect(linked).toContain(lamaran.id)
    expect(await screen.findByRole('heading', { level: 3, name: 'Lamaran' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hapus' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Hapus DEMO-DEV-004?' })
    expect(within(confirm).getByText(/Fitur, skenario, dan hasil ujinya tetap ada/)).toBeVisible()
    await user.click(within(confirm).getByRole('button', { name: 'Hapus Modul' }))
    expect(await screen.findByText('DEMO-DEV-004 dihapus.')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/pengembangan`))
    expect(db.devItems.some((i) => i.id === item.id)).toBe(false)
    expect(db.devItemFeatures.some((l) => l.itemId === item.id)).toBe(false)
    expect(db.modules.some((m) => m.id === lamaran.id)).toBe(true)
  })
})

describe('a Pengguna', () => {
  it('reads the modules but cannot change them', async () => {
    const { dataSource, byCode } = setup({ superAdmin: false, userId: '3' })
    const item = byCode('DEMO-DEV-002')
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    expect(await screen.findByRole('link', { name: 'DEMO-DEV-002' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tambah Modul' })).toBeNull()
    expect(within(await menu()).queryByRole('link', { name: 'Tambah Modul' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Unduh/ })).toBeNull()

    await router.navigate(`${P}/pengembangan/${item.id}`)
    expect(await screen.findByRole('heading', { level: 1, name: item.title })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Ubah' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hapus' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Atur Fitur' })).toBeNull()
  })

  it('sees no Pengembangan group while the project has no modules', async () => {
    const { db, dataSource, project } = setup({ superAdmin: false, userId: '3' })
    db.devItems = db.devItems.filter((i) => i.projectId !== project.id)
    renderRoute(`${P}/dashboard`, { dataSource })
    const nav = within(await menu())
    expect(await nav.findByRole('link', { name: /^Bug Reporting/ })).toBeVisible()
    expect(nav.queryByRole('link', { name: /^Semua Modul/ })).toBeNull()
  })
})
