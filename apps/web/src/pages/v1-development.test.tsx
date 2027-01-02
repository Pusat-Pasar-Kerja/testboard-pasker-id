import { devPercent, latestDevRow } from '@testboard/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { todayInJakarta } from '../lib/development'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Pengembangan (ADR 0030, owner's correction of 30 Dec 2026): every Fitur of the project is
 * recorded here first and is the same Fitur as in a Fase; each row of the team's progress
 * workbook belongs to one Fitur. Pengembangan › Fase › UAT › Bug Reporting.
 */
const P = '/projects/DEMO-KARIR'
const MAIN = 'DEMO-KARIR'

function setup({ superAdmin = true, userId }: { superAdmin?: boolean; userId?: string } = {}) {
  const db = createMockDb()
  if (userId) db.currentUserId = userId
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin })
  const project = db.projects.find((p) => p.project_code === MAIN)!
  const feature = (name: string) =>
    db.modules.find((m) => m.projectId === project.id && m.name === name)!
  const row = (code: string) =>
    db.devItems.find((i) => i.projectId === project.id && i.code === code)!
  const fase = db.cycles.find(
    (c) => c.projectId === project.id && c.title === 'Siklus UAT 1 - 2026',
  )!
  return { db, dataSource, project, feature, row, fase }
}

/**
 * The left menu, once the page has loaded. Browsers read a count as "<label> <n> Fitur"; the
 * test DOM has no layout, so it joins the parts without spaces.
 */
const menu = () => screen.findByRole('navigation', { name: 'Navigasi Utama' })
const counted = (label: string, n: number, unit = 'Fitur') =>
  new RegExp(`^${label}\\s*${n}\\s*${unit}$`)
const tableRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)

describe('the Pengembangan list', () => {
  it('lists every Fitur with its workbook rows; the Fase sit inside Pengembangan', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, fase } = setup()
    const rows = db.devItems.filter((i) => i.projectId === project.id).length
    const features = db.modules.filter((m) => m.projectId === project.id).length
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    expect(await screen.findByRole('heading', { level: 1, name: 'Pengembangan' })).toBeVisible()
    const table = within(await screen.findByRole('table'))
    expect(table.getByText('DEMO-DEV-001')).toBeInTheDocument()
    // One line per workbook row; Autentikasi has two rows (two releases) and both show.
    expect(tableRows()).toHaveLength(rows)
    expect(table.getAllByText('Autentikasi')).toHaveLength(2)
    // The name of the Fitur is the link of its row, not the ID (owner, 31 Dec 2026).
    expect(table.getAllByRole('link', { name: /^Autentikasi/ })).toHaveLength(2)
    expect(table.queryByRole('link', { name: 'DEMO-DEV-001' })).toBeNull()

    // One group in the owner's order (ADR 0031): Semua Fitur with its +, Semua Fase with its +,
    // the Fase folders, then UAT. The workbook's Phase column makes no folders of its own.
    const nav = within(await menu())
    const all = await nav.findByRole('link', { name: counted('Semua Fitur', features) })
    expect(all).toHaveAttribute('aria-current', 'page')
    const folderList = nav.getByRole('list', { name: 'Folder Fase' })
    const order = [
      all,
      nav.getByRole('link', { name: 'Tambah Fitur' }),
      nav.getByRole('link', { name: /^Semua Fase/ }),
      nav.getByRole('link', { name: 'Fase Baru' }),
      folderList,
      nav.getByRole('link', { name: /^Semua UAT/ }),
    ]
    order.reduce((before, next) => {
      expect(before.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      return next
    })
    const folders = within(folderList)
    expect(folders.getByRole('link', { name: new RegExp(`^${fase.title}`) })).toBeInTheDocument()
    expect(nav.queryByText('Fase', { selector: 'p' })).toBeNull()
    expect(nav.queryByRole('link', { name: /^Fase 2/ })).toBeNull()

    // The Phase chips filter the table and the summary tiles; Semua Fitur stays the page.
    const chips = screen.getByRole('group', { name: 'Fase Pengembangan' })
    expect(within(chips).getByRole('button', { name: 'Semua' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    // A Fitur with rows in two Phases counts in both.
    await user.click(within(chips).getByRole('button', { name: /^Fase 2/ }))
    await waitFor(() =>
      expect(new URLSearchParams(router.state.location.search).get('fase')).toBe('Fase 2'),
    )
    await waitFor(() => expect(tableRows()).toHaveLength(6))
    expect(within(screen.getByRole('table')).getByText('DEMO-DEV-008')).toBeInTheDocument()
    expect(all).toHaveAttribute('aria-current', 'page')
    // A Phase is a filter, not a folder: the trail has no step for it.
    const trail = within(screen.getByRole('navigation', { name: 'Lokasi Halaman' }))
    expect(trail.queryByText('Fase 2')).toBeNull()
    await user.click(within(chips).getByRole('button', { name: /^Fase 1/ }))
    await waitFor(() => expect(tableRows()).toHaveLength(4))
  })

  it('opens a Fitur on the same page as from its Fase, with Progres Pengembangan first', async () => {
    const user = userEvent.setup()
    const { dataSource, feature, fase } = setup()
    const auth = feature('Autentikasi')
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    // A click anywhere on the row opens its Fitur, here on the ID of its newest row (v1.12.1).
    await user.click(within(await screen.findByRole('table')).getByText('DEMO-DEV-008'))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/fase/${fase.id}/fitur/${auth.id}`),
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Autentikasi' })).toBeVisible()
    const box = await screen.findByRole('heading', { level: 2, name: 'Progres Pengembangan' })
    // The newest row first, the older one below it.
    expect(screen.getByText('DEMO-DEV-008 · Fase 2 · Rilis Q4-2026')).toBeVisible()
    expect(screen.getByText('Terbaru')).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Baris Sebelumnya' })).toBeVisible()
    expect(screen.getByText(/^DEMO-DEV-001/)).toBeVisible()
    // Above the scenarios of the Fitur.
    const scenarios = screen.getByText(/^Centang skenario untuk menyalinnya/)
    expect(box.compareDocumentPosition(scenarios) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The Fase it is in, marked as the one on screen.
    const inBox = within(box.closest('section') as HTMLElement)
    expect(inBox.getByRole('link', { name: 'Siklus UAT 1 - 2026' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('works out QA % and UAT % from the scenarios of the Fitur once they have results', async () => {
    const { dataSource, feature } = setup()
    const auth = (await dataSource.listDevFeatures(MAIN)).find(
      (f) => f.module.id === feature('Autentikasi').id,
    )!
    const latest = latestDevRow(auth)!
    const uat = devPercent(latest, auth.tests, 'uat')
    const qa = devPercent(latest, auth.tests, 'qa')
    expect(uat.auto).toBe(true)
    expect(qa).toMatchObject({ auto: false, value: 0 })
    renderRoute(`${P}/pengembangan/fitur/${auth.module.id}`, { dataSource })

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

  it('opens the Fitur of a row from an old link to that row', async () => {
    const { dataSource, row, feature, fase } = setup()
    const { router } = renderRoute(`${P}/pengembangan/${row('DEMO-DEV-002').id}`, { dataSource })
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `${P}/fase/${fase.id}/fitur/${feature('Lowongan Kerja').id}`,
      ),
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Lowongan Kerja' })).toBeVisible()
  })

  it('speaks English too', async () => {
    const dataSource = createMockDataSource({ latencyMs: 0 })
    await dataSource.updateProfile({ preferred_locale: 'en' })
    renderRoute(`${P}/pengembangan`, { dataSource, locale: 'en' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Development' })).toBeVisible()
    const nav = await screen.findByRole('navigation', { name: 'Main Navigation' })
    expect(await within(nav).findByRole('link', { name: /^All Features/ })).toBeInTheDocument()
    expect(await screen.findByRole('columnheader', { name: 'Feature' })).toBeVisible()
    expect(
      screen.getAllByRole('switch', { name: 'Show Autentikasi on the Public Page' }),
    ).toHaveLength(2)
    expect(within(nav).getByRole('link', { name: /^View the Public Page/ })).toHaveAttribute(
      'target',
      '_blank',
    )
  })
})

describe('an Admin records Fitur and their progress', () => {
  it('records a Fitur from the plus in the menu; it waits in Belum Masuk Fase', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const before = db.modules.filter((m) => m.projectId === project.id).length
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    await user.click(await within(await menu()).findByRole('link', { name: 'Tambah Fitur' }))
    const form = await screen.findByRole('dialog', { name: 'Tambah Fitur' })
    await user.type(within(form).getByLabelText(/^Nama Fitur/), 'Kalender Bursa Kerja')
    // The code follows the name until someone types their own.
    expect(within(form).getByLabelText(/^Kode Fitur/)).toHaveValue('KBK')
    await user.click(within(form).getByRole('button', { name: 'Simpan Fitur' }))

    expect(
      await screen.findByText('Kalender Bursa Kerja dicatat di Pengembangan.'),
    ).toBeInTheDocument()
    const added = db.modules.find((m) => m.projectId === project.id && m.module_code === 'KBK')!
    expect(added).toMatchObject({ name: 'Kalender Bursa Kerja' })
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/fase/tanpa-fase/fitur/${added.id}`),
    )
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Kalender Bursa Kerja' }),
    ).toBeVisible()
    expect(
      screen.getByText(
        'Fitur ini belum punya progres. Tekan Tambah Progres untuk mencatat baris dari workbook.',
      ),
    ).toBeVisible()
    const nav = within(await menu())
    expect(
      await nav.findByRole('link', { name: counted('Semua Fitur', before + 1) }),
    ).toBeInTheDocument()
    // It waits in Belum Masuk Fase, the folder of the page on screen.
    const waiting = within(nav.getByRole('list', { name: 'Fitur di Belum Masuk Fase' }))
    expect(waiting.getByRole('link', { name: /^Kalender Bursa Kerja/ })).toHaveAttribute(
      'aria-current',
      'page',
    )

    // Going back shows the list, not the form again.
    await router.navigate(-1)
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/pengembangan`))
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('refuses a name or a code that another Fitur already has', async () => {
    const user = userEvent.setup()
    renderRoute(`${P}/pengembangan?baru=fitur`)
    const form = await screen.findByRole('dialog', { name: 'Tambah Fitur' })
    await user.type(within(form).getByLabelText(/^Nama Fitur/), '  autentikasi ')
    const code = within(form).getByLabelText(/^Kode Fitur/)
    await user.clear(code)
    await user.type(code, 'loker')
    await user.click(within(form).getByRole('button', { name: 'Simpan Fitur' }))
    expect(await within(form).findByText('Nama ini sudah dipakai Fitur AUTH.')).toBeInTheDocument()
    expect(within(form).getByText('Sudah dipakai')).toBeInTheDocument()
    expect(within(form).getByLabelText(/^Kode Fitur/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('adds a progress row to a Fitur, edits it and deletes it; the Fitur stays', async () => {
    const user = userEvent.setup()
    const { db, dataSource, feature, fase } = setup()
    const lamaran = feature('Lamaran')
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Tambah Progres' }))
    const form = await screen.findByRole('dialog', { name: 'Tambah Progres Pengembangan' })
    expect(within(form).getByLabelText(/^ID/)).toHaveValue('DEMO-DEV-013')
    await user.selectOptions(within(form).getByLabelText(/^Fitur/), 'Lamaran (LAMAR)')
    await user.type(within(form).getByLabelText(/^Fase Pengembangan/), 'Fase 4')
    await user.click(within(form).getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText('DEMO-DEV-013 ditambahkan ke Lamaran.')).toBeInTheDocument()
    const added = db.devItems.find((i) => i.code === 'DEMO-DEV-013')!
    expect(added).toMatchObject({
      moduleId: lamaran.id,
      phase_label: 'Fase 4',
      stage: 'BACKLOG',
      status: 'TODO',
      last_update_on: todayInJakarta(),
    })
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/fase/${fase.id}/fitur/${lamaran.id}`),
    )
    expect(await screen.findByText('DEMO-DEV-013 · Fase 4')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Ubah' }))
    const edit = await screen.findByRole('dialog', { name: 'Ubah DEMO-DEV-013' })
    await user.selectOptions(within(edit).getByLabelText(/^Status/), 'Tahap UAT')
    await user.type(within(edit).getByLabelText(/^Tindak Lanjut/), 'Siapkan UAT bersama.')
    await user.click(within(edit).getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('DEMO-DEV-013 milik Lamaran disimpan.')).toBeInTheDocument()
    expect(added).toMatchObject({ status: 'UAT', follow_up: 'Siapkan UAT bersama.' })

    await user.click(screen.getByRole('button', { name: 'Hapus DEMO-DEV-013' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Hapus DEMO-DEV-013?' })
    expect(within(confirm).getByText(/Fitur, skenario, dan hasil ujinya tetap ada/)).toBeVisible()
    await user.click(within(confirm).getByRole('button', { name: 'Hapus Progres' }))
    expect(await screen.findByText('DEMO-DEV-013 dihapus.')).toBeInTheDocument()
    expect(db.devItems.some((i) => i.id === added.id)).toBe(false)
    expect(db.modules.some((m) => m.id === lamaran.id)).toBe(true)
    expect(await screen.findByText('DEMO-DEV-004 · Fase 1 · Rilis Q3-2026')).toBeVisible()
  })

  it('chooses which Fitur the public home page shows, one by one or all at once', async () => {
    const user = userEvent.setup()
    const { db, dataSource, feature } = setup()
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    expect(await screen.findByText('9 dari 11 Fitur tampil di halaman publik')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Lihat di Halaman Publik/ })).toHaveAttribute(
      'href',
      '/publik#pengembangan',
    )
    const palsu = screen.getByRole('switch', { name: 'Tampilkan Lapor Lowongan Palsu di Publik' })
    expect(palsu).not.toBeChecked()
    await user.click(palsu)
    expect(
      await screen.findByText('Lapor Lowongan Palsu kini tampil di halaman publik.'),
    ).toBeInTheDocument()
    expect(feature('Lapor Lowongan Palsu').dev_public).toBe(true)
    // The switch sits in a row that opens its Fitur when clicked; the switch keeps its own click.
    expect(router.state.location.pathname).toBe(`${P}/pengembangan`)

    await user.click(screen.getByRole('button', { name: 'Tampilkan Semua' }))
    const ask = await screen.findByRole('alertdialog', {
      name: 'Tampilkan 11 Fitur di Halaman Publik?',
    })
    await user.click(within(ask).getByRole('button', { name: 'Tampilkan Semua' }))
    expect(await screen.findByText('11 Fitur kini tampil di halaman publik.')).toBeInTheDocument()
    expect(db.modules.filter((m) => m.dev_public)).toHaveLength(11)
    await user.click(await screen.findByRole('button', { name: 'Sembunyikan Semua' }))
    expect(
      await screen.findByText('Semua Fitur disembunyikan dari halaman publik.'),
    ).toBeInTheDocument()
    expect(db.modules.some((m) => m.dev_public)).toBe(false)
  })

  it('has an on/off switch for every column of the public table', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup()
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Atur Kolom' }))
    const open = () => screen.findByRole('dialog', { name: 'Atur Kolom Tabel Publik' })
    let dialog = within(await open())
    expect(dialog.getAllByRole('switch')).toHaveLength(14)
    // The name always shows; Product Owner, Prioritas and Update Terakhir start switched off.
    expect(dialog.getByRole('switch', { name: 'Fitur' })).toBeDisabled()
    expect(dialog.getByRole('switch', { name: 'Fitur' })).toBeChecked()
    const off = (names: string[]) =>
      names.forEach((name) => expect(dialog.getByRole('switch', { name })).not.toBeChecked())
    off(['Product Owner', 'Prioritas', 'Update Terakhir'])
    for (const name of ['ID', 'Fase', 'Sprint/Rilis', 'Tahap', 'Status', '% Progres', 'UAT %']) {
      expect(dialog.getByRole('switch', { name })).toBeChecked()
    }
    expect(dialog.getAllByText('Internal')).toHaveLength(2)
    expect(dialog.getByRole('switch', { name: 'Product Owner' })).toHaveAccessibleDescription(
      'Nama penanggung jawab ikut terlihat masyarakat.',
    )
    expect(dialog.getByRole('button', { name: 'Kembalikan ke Awal' })).toBeDisabled()

    await user.click(dialog.getByRole('switch', { name: 'Product Owner' }))
    await user.click(dialog.getByRole('switch', { name: 'Dev %' }))
    await user.click(dialog.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Kolom tabel publik disimpan.')).toBeInTheDocument()
    expect((await dataSource.getDevPublicColumns(MAIN)).columns).toEqual([
      'code',
      'phase',
      'release',
      'owner',
      'stage',
      'status',
      'progress',
      'target',
      'qa',
      'uat',
    ])

    // One press puts the usual columns back; nothing changes until Simpan.
    await user.click(screen.getByRole('button', { name: 'Atur Kolom' }))
    dialog = within(await open())
    expect(dialog.getByRole('switch', { name: 'Product Owner' })).toBeChecked()
    await user.click(dialog.getByRole('button', { name: 'Kembalikan ke Awal' }))
    off(['Product Owner'])
    expect(dialog.getByRole('switch', { name: 'Dev %' })).toBeChecked()
    await user.click(dialog.getByRole('button', { name: 'Batal' }))
    expect((await dataSource.getDevPublicColumns(MAIN)).columns).toContain('owner')

    await router.navigate('/publik')
    const table = await screen.findByRole('table', {
      name: 'Progres pengembangan Demo Portal Karier',
    })
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((head) => head.textContent)
    expect(heads).toContain('Product Owner')
    expect(heads).not.toContain('Dev %')
  })

  it('adds recorded Fitur to a Fase; taking one out keeps it in Pengembangan', async () => {
    const user = userEvent.setup()
    const { db, dataSource, feature, row, fase } = setup()
    const palsu = feature('Lapor Lowongan Palsu')
    const { router } = renderRoute(`${P}/fase/${fase.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Masukkan Fitur' }))
    const pick = await screen.findByRole('dialog', {
      name: 'Masukkan Fitur ke Siklus UAT 1 - 2026',
    })
    // Only Fitur recorded in Pengembangan and not in this Fase yet.
    expect(within(pick).queryByRole('checkbox', { name: /^Autentikasi/ })).toBeNull()
    await user.click(within(pick).getByRole('checkbox', { name: /^Lapor Lowongan Palsu/ }))
    await user.click(within(pick).getByRole('button', { name: 'Masukkan 1 Fitur' }))
    expect(
      await screen.findByText('1 Fitur dimasukkan ke Siklus UAT 1 - 2026.'),
    ).toBeInTheDocument()
    expect(db.phaseFeatures).toContainEqual({ cycleId: fase.id, moduleId: palsu.id })

    await router.navigate(`${P}/fase/${fase.id}/fitur/${palsu.id}`)
    await user.click(await screen.findByRole('button', { name: 'Keluarkan dari Fase' }))
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Keluarkan Lapor Lowongan Palsu dari Siklus UAT 1 - 2026?',
    })
    expect(within(confirm).getByText(/tetap tercatat di Pengembangan/)).toBeVisible()
    await user.click(within(confirm).getByRole('button', { name: 'Keluarkan dari Fase' }))
    expect(
      await screen.findByText('Lapor Lowongan Palsu dikeluarkan dari Siklus UAT 1 - 2026.'),
    ).toBeInTheDocument()
    expect(db.phaseFeatures.some((f) => f.moduleId === palsu.id)).toBe(false)
    expect(db.modules.some((m) => m.id === palsu.id)).toBe(true)
    expect(row('DEMO-DEV-009').moduleId).toBe(palsu.id)
  })

  it('records a new Fitur from the Fase and ticks it right away', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project, fase } = setup()
    renderRoute(`${P}/fase/${fase.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Masukkan Fitur' }))
    await screen.findByRole('dialog', { name: 'Masukkan Fitur ke Siklus UAT 1 - 2026' })
    await user.click(screen.getByRole('button', { name: /^Catat Fitur Baru/ }))
    const record = await screen.findByRole('dialog', { name: 'Catat Fitur Baru di Pengembangan' })
    await user.type(within(record).getByLabelText(/^Nama Fitur/), 'Gig Workers')
    await user.click(within(record).getByRole('button', { name: 'Simpan Fitur' }))

    const pick = await screen.findByRole('dialog', {
      name: 'Masukkan Fitur ke Siklus UAT 1 - 2026',
    })
    expect(await within(pick).findByRole('checkbox', { name: /^Gig Workers/ })).toBeChecked()
    await user.click(within(pick).getByRole('button', { name: 'Masukkan 1 Fitur' }))
    expect(
      await screen.findByText('1 Fitur dimasukkan ke Siklus UAT 1 - 2026.'),
    ).toBeInTheDocument()
    const gig = db.modules.find((m) => m.projectId === project.id && m.name === 'Gig Workers')!
    expect(db.phaseFeatures).toContainEqual({ cycleId: fase.id, moduleId: gig.id })
  })

  it('deletes a Fitur from Pengembangan only when no Fase or scenario holds it', async () => {
    const user = userEvent.setup()
    const { db, dataSource, feature } = setup()
    await expect(
      dataSource.deleteDevFeature(MAIN, feature('Lowongan Kerja').id, null),
    ).rejects.toMatchObject({ status: 409, details: [{ message: 'FEATURE_IN_USE' }] })

    const [made] = await dataSource.recordDevFeatures(MAIN, {
      features: [{ module_code: 'UJIHAPUS', name: 'Uji Hapus' }],
    })
    await dataSource.createDevRow(MAIN, { module_id: made!.module.id, code: 'DEMO-DEV-020' })
    const { router } = renderRoute(`${P}/pengembangan/fitur/${made!.module.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Hapus Fitur' }))
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Hapus Uji Hapus dari Pengembangan?',
    })
    expect(
      await within(confirm).findByText('1 baris progres ikut dihapus: DEMO-DEV-020.'),
    ).toBeVisible()
    await user.click(within(confirm).getByRole('button', { name: 'Hapus Fitur' }))
    expect(await screen.findByText('Uji Hapus dihapus dari Pengembangan.')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/pengembangan`))
    expect(db.modules.some((m) => m.id === made!.module.id)).toBe(false)
    expect(db.devItems.some((i) => i.code === 'DEMO-DEV-020')).toBe(false)
  })
})

describe('a Pengguna', () => {
  it('reads every Fitur and its progress but cannot change them', async () => {
    const user = userEvent.setup()
    const { dataSource, feature } = setup({ superAdmin: false, userId: '3' })
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })

    const table = within(await screen.findByRole('table'))
    expect(table.getByText('DEMO-DEV-002')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tambah Fitur' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tambah Progres' })).toBeNull()
    expect(within(await menu()).queryByRole('link', { name: 'Tambah Fitur' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Unduh/ })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    expect(screen.queryByText(/tampil di halaman publik/)).toBeNull()

    await user.click(table.getByRole('link', { name: /^Lowongan Kerja/ }))
    const loker = feature('Lowongan Kerja')
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/pengembangan/fitur/${loker.id}`),
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Lowongan Kerja' })).toBeVisible()
    const box = screen.getByRole('heading', { level: 2, name: 'Progres Pengembangan' })
    expect(box).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Ubah' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ubah Fitur' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hapus Fitur' })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    // The Fase it is in, as text: a Pengguna does not open the Fase folders.
    const inBox = within(box.closest('section') as HTMLElement)
    expect(inBox.getByText('Siklus UAT 1 - 2026')).toBeVisible()
    expect(inBox.queryByRole('link', { name: 'Siklus UAT 1 - 2026' })).toBeNull()
  })

  it('sees every Fitur of the project, also before any progress row', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup({ superAdmin: false, userId: '3' })
    db.devItems = db.devItems.filter((i) => i.projectId !== project.id)
    const features = db.modules.filter((m) => m.projectId === project.id).length
    const { router } = renderRoute(`${P}/pengembangan`, { dataSource })
    const nav = within(await menu())
    expect(
      await nav.findByRole('link', { name: counted('Semua Fitur', features) }),
    ).toBeInTheDocument()
    await waitFor(() => expect(tableRows()).toHaveLength(features))
    for (const line of tableRows()) {
      expect(within(line).getByText('Belum Ada Progres')).toBeInTheDocument()
      // No row ID yet, so the name is the link that opens the Fitur (owner, 31 Dec 2026).
      expect(within(line).getByRole('link')).toHaveTextContent(/\S/)
    }

    // A click anywhere on such a row opens its Fitur too.
    const first = tableRows()[0]!
    const name = within(first).getByRole('link').textContent
    const opened = db.modules.find((m) => m.projectId === project.id && m.name === name)!
    await user.click(within(first).getByText('Belum Ada Progres'))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`${P}/pengembangan/fitur/${opened.id}`),
    )
  })
})

describe('the public home page', () => {
  it('shows the chosen Fitur in one table like the sheet of the team', async () => {
    const { dataSource } = setup({ superAdmin: false })
    renderRoute('/publik', { dataSource })

    const heading = await screen.findByRole('heading', { level: 2, name: 'Progres Pengembangan' })
    const section = heading.closest('section') as HTMLElement
    const totals = screen.queryByRole('heading', {
      level: 2,
      name: 'Ringkasan Semua UAT yang Dibuka',
    })
    if (totals) {
      expect(
        heading.compareDocumentPosition(totals) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
    const inside = within(section)
    expect(inside.getByRole('heading', { level: 3, name: 'Demo Portal Karier' })).toBeVisible()

    const table = within(
      inside.getByRole('table', { name: 'Progres pengembangan Demo Portal Karier' }),
    )
    expect(table.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'ID',
      'Fase',
      'Fitur',
      'Sprint/Rilis',
      'Tahap',
      'Status',
      '% Progres',
      'Target Selesai',
      'Dev %',
      'QA %',
      'UAT %',
    ])
    const rows = table.getAllByRole('row').slice(1)
    const codes = rows.map((row) => within(row).getAllByRole('cell')[0]!.textContent ?? '')
    expect(codes).toHaveLength(9)
    expect(codes).toEqual([...codes].sort())
    expect(table.getByRole('rowheader', { name: 'Notifikasi Lamaran' })).toBeInTheDocument()
    expect(inside.queryByText('Lapor Lowongan Palsu')).toBeNull()
    // Product Owner, Prioritas and Tindak Lanjut stay in the workspace.
    expect(section.textContent).not.toMatch(
      /Tim Produk|Kritis|Perbaikan setelah UAT|Menunggu data dari mitra/,
    )
    // The colours of the rows are explained, each once.
    const legend = within(inside.getByRole('list', { name: 'Arti Warna Baris' }))
    expect(legend.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Sudah Rilis',
      'Dalam Pengembangan',
      'Ditunda',
      'Daftar Tunggu',
    ])
  })

  it('finds a Fitur by its name and narrows the table to a Fase and a stage', async () => {
    const user = userEvent.setup()
    const { dataSource } = setup({ superAdmin: false })
    renderRoute('/publik', { dataSource })
    const table = await screen.findByRole('table', {
      name: 'Progres pengembangan Demo Portal Karier',
    })
    const names = () =>
      within(table)
        .getAllByRole('rowheader')
        .map((head) => head.textContent)
    const all = names().length

    await user.type(screen.getByRole('searchbox', { name: 'Kata Kunci' }), 'notif{Enter}')
    expect(await screen.findByText(`Menampilkan 1 dari ${all} Fitur`)).toBeInTheDocument()
    expect(names()).toEqual(['Notifikasi Lamaran'])
    await user.click(screen.getByRole('button', { name: 'Hapus Filter' }))
    expect(names()).toHaveLength(all)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Tahap' }), 'Daftar Tunggu')
    const waiting = names()
    expect(waiting).toContain('Aplikasi Seluler')
    expect(waiting.length).toBeLessThan(all)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Fase' }), 'Fase 2')
    expect(names()).not.toContain('Aplikasi Seluler')
    expect(names().length).toBeLessThan(waiting.length)
  })

  it('shows only the columns that are switched on, and no totals without the stage', async () => {
    const { dataSource } = setup()
    await dataSource.setDevPublicColumns(MAIN, { columns: ['progress', 'phase'] })
    renderRoute('/publik', { dataSource })
    const table = await screen.findByRole('table', {
      name: 'Progres pengembangan Demo Portal Karier',
    })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((head) => head.textContent),
    ).toEqual(['Fase', 'Fitur', '% Progres'])
    const section = table.closest('section') as HTMLElement
    expect(section.textContent).not.toMatch(/Daftar Tunggu|DEMO-DEV|Desember 2026/)
    expect(within(section).queryByRole('combobox', { name: 'Tahap' })).toBeNull()
  })
})
