import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { UNASSIGNED_PHASE } from '../lib/uat'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Bulk actions on Semua Fitur, the feature folders of a Fase and Kelompok Skenario (ADR 0032,
 * owner's request of 1 Jan 2027): tick several, show or hide them publicly, delete them after a
 * check that names what happens, take folders out of a Fase, and add many groups from rows
 * copied out of Excel.
 */
const P = '/projects/DEMO-KARIR'
const MAIN = 'DEMO-KARIR'

type User = ReturnType<typeof userEvent.setup>

function setup({ superAdmin = true, userId }: { superAdmin?: boolean; userId?: string } = {}) {
  const db = createMockDb()
  if (userId) db.currentUserId = userId
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin })
  const project = db.projects.find((p) => p.project_code === MAIN)!
  // Looked up again every time: a dry run puts copies of the demo data back in place.
  const feature = (name: string) =>
    db.modules.find((m) => m.projectId === project.id && m.name === name)
  const fase = db.cycles.find((c) => c.projectId === project.id)!
  return { db, dataSource, project, feature, fase }
}

/** A Fitur recorded in Pengembangan only: no row, no Fase, no scenario. */
async function record(
  dataSource: ReturnType<typeof setup>['dataSource'],
  code: string,
  name: string,
) {
  const [made] = await dataSource.recordDevFeatures(MAIN, {
    features: [{ module_code: code, name }],
  })
  return made!.module.id
}

/**
 * Ticks an item. The test DOM has no layout, so a list that is a table on a laptop and cards on
 * a phone holds both; the first checkbox is enough.
 */
async function tick(user: User, name: string) {
  await user.click((await screen.findAllByRole('checkbox', { name: `Pilih ${name}` }))[0]!)
}

describe('Baris Progres in bulk', () => {
  it('deletes the ticked progress rows of a Fitur after the check; the Fitur stays', async () => {
    const { db, dataSource } = setup()
    const moduleId = await record(dataSource, 'UJIBARIS', 'Uji Baris')
    for (const code of ['UJI-1', 'UJI-2', 'UJI-3']) {
      await dataSource.createDevRow(MAIN, { module_id: moduleId, code })
    }
    const rows = () =>
      db.devItems
        .filter((d) => d.moduleId === moduleId)
        .map((d) => d.code)
        .sort()
    expect(rows()).toEqual(['UJI-1', 'UJI-2', 'UJI-3'])
    const user = userEvent.setup()
    renderRoute(`${P}/pengembangan/fitur/${moduleId}`, { dataSource })
    // The latest row and the older ones below it all have a box, and one ticks them all.
    expect(await screen.findByRole('checkbox', { name: 'Pilih Semua' })).toBeInTheDocument()
    await tick(user, 'UJI-1')
    await tick(user, 'UJI-3')
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Baris Progres?' })
    expect(await within(dialog).findByText('2 akan dihapus.')).toBeInTheDocument()
    expect(
      within(dialog).getByText('Fitur, skenario, dan hasil ujinya tetap ada.'),
    ).toBeInTheDocument()
    expect(rows()).toHaveLength(3)
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 2' }))
    expect(await screen.findByText('2 dihapus')).toBeInTheDocument()
    expect(rows()).toEqual(['UJI-2'])
    expect(db.modules.some((m) => m.id === moduleId)).toBe(true)
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Pilih UJI-1' })).not.toBeInTheDocument(),
    )
  })

  it('shows no boxes to a member who may not change progress', async () => {
    const { db, dataSource } = setup({ superAdmin: false })
    const moduleId = await record(dataSource, 'UJILIHAT', 'Uji Lihat')
    await dataSource.createDevRow(MAIN, { module_id: moduleId, code: 'LIHAT-1' })
    // Demo Pemantau only reads the project.
    db.currentUserId = '6'
    renderRoute(`${P}/pengembangan/fitur/${moduleId}`, { dataSource })
    expect(await screen.findByText('LIHAT-1', { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /^Pilih/ })).not.toBeInTheDocument()
  })
})

describe('Semua Fitur in bulk', () => {
  it('shows the ticked Fitur publicly and skips the one without progress, with the reason', async () => {
    const { db, dataSource, feature } = setup()
    await record(dataSource, 'UJITAMPIL', 'Uji Tampil')
    const user = userEvent.setup()
    renderRoute(`${P}/pengembangan`, { dataSource })
    await screen.findByRole('table')

    await tick(user, 'Lapor Lowongan Palsu')
    await tick(user, 'Beranda Baru')
    await tick(user, 'Uji Tampil')
    // Autentikasi has two rows (two lines): ticking one line ticks the Fitur, so both lines.
    await tick(user, 'Autentikasi')
    const lines = screen.getAllByRole('checkbox', { name: 'Pilih Autentikasi' })
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(line).toBeChecked()

    const bar = screen.getByRole('region', { name: '4 dipilih' })
    await user.selectOptions(
      within(bar).getByRole('combobox', { name: 'Halaman Publik' }),
      'Tampilkan',
    )
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 4' }))
    expect(await screen.findByText('2 diubah · 1 sudah sesuai · 1 dilewati')).toBeInTheDocument()
    expect(
      screen.getByText(/belum punya progres, jadi belum bisa tampil di publik/),
    ).toBeInTheDocument()
    expect(screen.getByText('UJITAMPIL')).toBeInTheDocument()
    expect(feature('Lapor Lowongan Palsu')?.dev_public).toBe(true)
    expect(feature('Beranda Baru')?.dev_public).toBe(true)
    expect(feature('Autentikasi')?.dev_public).toBe(true)
    expect(feature('Uji Tampil')?.dev_public).toBeFalsy()
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()

    // Hiding needs no progress row, so nothing is skipped.
    await tick(user, 'Lapor Lowongan Palsu')
    await tick(user, 'Uji Tampil')
    const again = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(again).getByRole('combobox'), 'Sembunyikan')
    await user.click(within(again).getByRole('button', { name: 'Terapkan ke 2' }))
    expect(await screen.findByText('1 diubah · 1 sudah sesuai')).toBeInTheDocument()
    expect(feature('Lapor Lowongan Palsu')?.dev_public).toBe(false)
    expect(db.modules.filter((m) => m.dev_public).length).toBeGreaterThan(0)
  })

  it('deletes the ticked Fitur after a check, moving their problems to a Fitur that stays', async () => {
    const { db, dataSource, project, feature } = setup()
    const first = await record(dataSource, 'UJIHAPUS1', 'Uji Hapus Satu')
    const second = await record(dataSource, 'UJIHAPUS2', 'Uji Hapus Dua')
    await dataSource.createDevRow(MAIN, { module_id: first, code: 'DEMO-DEV-020' })
    const problem = db.defects.find((d) => d.projectId === project.id)!
    problem.moduleId = first
    const lamaran = feature('Lamaran')!
    const user = userEvent.setup()
    renderRoute(`${P}/pengembangan`, { dataSource })
    await screen.findByRole('table')

    await tick(user, 'Uji Hapus Satu')
    await tick(user, 'Uji Hapus Dua')
    await tick(user, 'Lowongan Kerja')
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 3 Fitur?' })
    const target = within(dialog).getByRole('combobox', { name: /Masalahnya Pindah ke/ })
    expect(target).toHaveDisplayValue('Tanpa Fitur')
    // A ticked Fitur is deleted too, so it is never offered as the target.
    expect(within(target).queryByRole('option', { name: 'UJIHAPUS1 - Uji Hapus Satu' })).toBeNull()
    expect(await within(dialog).findByText('2 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText('1 baris progres ikut dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText('1 masalah ikut pindah.')).toBeInTheDocument()
    // A Fitur still in a Fase is skipped, with the reason; nothing is deleted while checking.
    expect(
      within(dialog).getByText(/masih ada di Fase atau masih punya skenario/),
    ).toBeInTheDocument()
    expect(db.modules.some((m) => m.id === first)).toBe(true)

    await user.selectOptions(target, 'LAMAR - Lamaran')
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 2' }))
    expect(await screen.findByText('2 dihapus · 1 dilewati')).toBeInTheDocument()
    expect(db.modules.some((m) => m.id === first || m.id === second)).toBe(false)
    expect(db.devItems.some((i) => i.code === 'DEMO-DEV-020')).toBe(false)
    expect(db.defects.find((d) => d.id === problem.id)?.moduleId).toBe(lamaran.id)
    expect(feature('Lowongan Kerja')).toBeDefined()
  })

  it('has no checkboxes for a Pengguna, who may not change Fitur', async () => {
    const { dataSource } = setup({ superAdmin: false, userId: '3' })
    renderRoute(`${P}/pengembangan`, { dataSource })
    await screen.findByRole('table')
    expect(screen.queryAllByRole('checkbox', { name: /^Pilih/ })).toHaveLength(0)
  })
})

describe('the feature folders of a Fase in bulk', () => {
  it('takes the ticked folders out of the Fase; the Fitur stay in Pengembangan', async () => {
    const { db, dataSource, feature, fase } = setup()
    const profil = feature('Profil Pencari Kerja')!
    const lamaran = feature('Lamaran')!
    const inFase = () =>
      db.cases.filter(
        (c) =>
          c.cycleId === fase.id &&
          c.case_status !== 'ARCHIVED' &&
          (c.moduleId === profil.id || c.moduleId === lamaran.id),
      )
    expect(inFase().length).toBeGreaterThan(0)
    const user = userEvent.setup()
    renderRoute(`${P}/fase/${fase.id}`, { dataSource })

    await tick(user, 'Profil Pencari Kerja')
    await tick(user, 'Lamaran')
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    // Copy and move stay in the same bar.
    expect(within(bar).getByRole('button', { name: 'Salin ke Fase…' })).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Pindahkan ke Fase…' })).toBeInTheDocument()
    // Taken out of this Fase, as with each folder's own Keluarkan dari Fase.
    await user.click(within(bar).getByRole('button', { name: 'Keluarkan Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: `Keluarkan 2 Folder Fitur dari ${fase.title}?`,
    })
    expect(await within(dialog).findByText('2 akan dikeluarkan.')).toBeInTheDocument()
    expect(within(dialog).getAllByText(/skenario yang (belum|sudah) diuji/).length).toBeGreaterThan(
      0,
    )
    expect(within(dialog).getByText(/Fiturnya tetap tercatat di Pengembangan/)).toBeInTheDocument()
    expect(inFase().length).toBeGreaterThan(0)

    await user.click(within(dialog).getByRole('button', { name: 'Keluarkan 2' }))
    expect(await screen.findByText('2 dikeluarkan')).toBeInTheDocument()
    expect(inFase()).toHaveLength(0)
    expect(feature('Profil Pencari Kerja')).toBeDefined()
    expect(feature('Lamaran')).toBeDefined()
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Pilih Lamaran' })).not.toBeInTheDocument(),
    )
  })

  it('skips a Fitur that waits in Belum Masuk Fase: there is nothing to take out', async () => {
    const { db, dataSource, feature } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/fase/${UNASSIGNED_PHASE}`, { dataSource })

    await tick(user, 'Notifikasi Lamaran')
    await user.click(screen.getByRole('button', { name: 'Keluarkan Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Keluarkan 1 Folder Fitur dari Belum Masuk Fase?',
    })
    expect(
      await within(dialog).findByText('Tidak ada yang bisa dikeluarkan dari pilihan ini.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText(/belum masuk Fase mana pun/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Keluarkan' })).toBeDisabled()
    expect(feature('Notifikasi Lamaran')).toBeDefined()
    expect(db.modules.length).toBeGreaterThan(0)
  })
})

describe('Kelompok Skenario in bulk', () => {
  it('adds many groups from pasted rows after a preview', async () => {
    const { dataSource } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/settings`, { dataSource })

    await user.click(await screen.findByRole('tab', { name: 'Banyak Sekaligus' }))
    const rows = [
      'Alur Pendaftaran\tLOKER\tDokumen Kebutuhan Karirhub\t1.0',
      'Autentikasi Pengguna',
      'Alur Lain\tTIDAKADA',
    ].join('\n')
    await user.click(screen.getByRole('textbox', { name: 'Baris dari Excel' }))
    await user.paste(rows)
    await user.click(screen.getByRole('button', { name: 'Periksa' }))
    expect(await screen.findByText('1 siap · 2 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/sudah ada/)).toBeInTheDocument()
    expect(screen.getByText(/ada Kode Fitur yang tidak ditemukan/)).toBeInTheDocument()
    expect((await dataSource.listSuites(MAIN)).some((s) => s.name === 'Alur Pendaftaran')).toBe(
      false,
    )

    await user.click(screen.getByRole('button', { name: 'Tambah 1' }))
    expect(await screen.findByText('1 ditambahkan · 2 dilewati')).toBeInTheDocument()
    const added = (await dataSource.listSuites(MAIN)).find((s) => s.name === 'Alur Pendaftaran')
    expect(added).toMatchObject({
      module: { module_code: 'LOKER' },
      reference_document: 'Dokumen Kebutuhan Karirhub',
      reference_version: '1.0',
    })
    expect(await screen.findByText('Alur Pendaftaran')).toBeInTheDocument()
    // Back on the single form, ready for the next one.
    expect(screen.getByRole('tab', { name: 'Satu per Satu' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('deletes the ticked groups after a check; their scenarios stay', async () => {
    const { db, dataSource, project } = setup()
    const before = db.cases.filter((c) => c.projectId === project.id).length
    const user = userEvent.setup()
    renderRoute(`${P}/settings`, { dataSource })

    await tick(user, 'Autentikasi Pengguna')
    await tick(user, 'Profil & Dokumen')
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Kelompok Skenario?' })
    expect(await within(dialog).findByText('2 akan dihapus.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 2' }))
    expect(await screen.findByText('2 dihapus')).toBeInTheDocument()
    const names = (await dataSource.listSuites(MAIN)).map((s) => s.name)
    expect(names).not.toContain('Autentikasi Pengguna')
    expect(names).not.toContain('Profil & Dokumen')
    expect(db.cases.filter((c) => c.projectId === project.id)).toHaveLength(before)
  })
})
