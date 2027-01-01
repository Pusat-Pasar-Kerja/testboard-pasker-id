import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Bulk actions on the website lists and the project team (ADR 0032, owner's request of
 * 1 Jan 2027): projects archived and deleted together (the Super Admin types the count),
 * accounts given a website role or switched off together, members removed together, and many
 * projects or members added from rows copied out of Excel, with a preview first.
 */
const P = '/projects/DEMO-KARIR'

function setup(options: { superAdmin?: boolean; siteAdmin?: boolean } = {}) {
  const db = createMockDb()
  const dataSource = createMockDataSource({
    latencyMs: 0,
    db,
    superAdmin: options.superAdmin ?? true,
    siteAdmin: options.siteAdmin,
  })
  return { db, dataSource }
}

describe('projects in bulk', () => {
  it('archives the ticked projects together and reports it', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    renderRoute('/admin/projects', { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih DEMO-KARIR' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih DEMO-LATIH' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Arsip' }), 'Arsipkan')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    // Like the project's own Arsipkan, the bar asks first, in the same words.
    const ask = await screen.findByRole('alertdialog', { name: 'Arsipkan 2 Proyek?' })
    expect(within(ask).getByText(/tidak bisa diubah sampai diaktifkan lagi/)).toBeInTheDocument()
    expect(db.projects.some((p) => p.archived)).toBe(false)
    await user.click(within(ask).getByRole('button', { name: 'Arsipkan' }))
    expect(await screen.findByText('2 diubah')).toBeInTheDocument()
    expect(db.projects.map((p) => p.archived)).toEqual([true, true])
    expect(await screen.findAllByText('Diarsipkan')).toHaveLength(2)
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('deletes the ticked projects only after the Super Admin types the count', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    renderRoute('/admin/projects', { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Semua' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Proyek?' })
    // The check names what goes with the projects before anything is deleted.
    expect(await within(dialog).findByText('2 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText(/UAT ikut dihapus/)).toBeInTheDocument()
    expect(within(dialog).getByText(/masalah ikut dihapus/)).toBeInTheDocument()
    expect(db.projects).toHaveLength(2)
    const confirm = within(dialog).getByRole('button', { name: 'Hapus 2' })
    const count = within(dialog).getByLabelText('Ketik 2 untuk memastikan.')
    expect(confirm).toBeDisabled()
    await user.type(count, '1')
    expect(confirm).toBeDisabled()
    await user.clear(count)
    await user.type(count, '2')
    await user.click(confirm)
    // The report stays while the list shows it is empty now.
    expect(await screen.findByText('2 dihapus')).toBeInTheDocument()
    expect(db.projects).toHaveLength(0)
    expect(await screen.findByText(/Belum ada proyek/)).toBeInTheDocument()
  })

  it('gives a website Admin the archive but keeps Hapus Sekaligus for the Super Admin', async () => {
    const { dataSource } = setup({ siteAdmin: true })
    const user = userEvent.setup()
    renderRoute('/admin/projects', { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih DEMO-KARIR' }))
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    expect(within(bar).getByRole('combobox', { name: 'Arsip' })).toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: 'Hapus Sekaligus' })).not.toBeInTheDocument()
  })

  it('ticks a card on Semua Proyek without opening it, and the card still opens', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    const { router } = renderRoute('/projects', { dataSource })
    const box = await screen.findByRole('checkbox', { name: 'Pilih DEMO-LATIH' })
    await user.click(box)
    expect(router.state.location.pathname).toBe('/projects')
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Arsip' }), 'Arsipkan')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 1' }))
    const ask = await screen.findByRole('alertdialog', { name: 'Arsipkan 1 Proyek?' })
    await user.click(within(ask).getByRole('button', { name: 'Arsipkan' }))
    expect(await screen.findByText('1 diubah')).toBeInTheDocument()
    expect(db.projects.find((p) => p.project_code === 'DEMO-LATIH')?.archived).toBe(true)

    const card = screen.getByRole('checkbox', { name: 'Pilih DEMO-KARIR' }).closest('li')
    await user.click(within(card as HTMLElement).getByRole('link', { name: 'Demo Portal Karier' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`${P}/dashboard`))
  })

  it('shows a User no checkboxes on the project cards', async () => {
    const { dataSource } = setup({ superAdmin: false })
    renderRoute('/projects', { dataSource })
    await screen.findAllByText('Demo Portal Karier')
    expect(screen.queryByRole('checkbox', { name: /^Pilih/ })).not.toBeInTheDocument()
  })

  it('adds many projects from pasted rows after a preview', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    renderRoute('/admin/projects', { dataSource })
    await user.click(await screen.findByRole('button', { name: 'Buat Proyek' }))
    const dialog = await screen.findByRole('dialog', { name: 'Buat Proyek Baru' })
    await user.click(within(dialog).getByRole('tab', { name: 'Banyak Sekaligus' }))
    const rows = [
      'KARIRHUB\tKarirhub\tUAT Fase 1',
      'SIAPKERJA\tSiapkerja',
      'DEMO-KARIR\tSudah Ada',
      'TANPA-NAMA\t',
    ].join('\n')
    await user.click(within(dialog).getByRole('textbox', { name: 'Baris dari Excel' }))
    await user.paste(rows)
    await user.click(within(dialog).getByRole('button', { name: 'Periksa' }))
    expect(await within(dialog).findByText('2 siap · 2 dilewati')).toBeInTheDocument()
    expect(within(dialog).getByText(/Nama Proyek wajib diisi/)).toBeInTheDocument()
    const taken = within(dialog).getByRole('cell', { name: 'DEMO-KARIR' }).closest('tr')
    expect(within(taken as HTMLElement).getByText(/sudah ada/)).toBeInTheDocument()
    expect(db.projects).toHaveLength(2)
    await user.click(within(dialog).getByRole('button', { name: 'Tambah 2' }))
    expect(await screen.findByText('2 ditambahkan · 2 dilewati')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(db.projects.map((p) => p.project_code)).toEqual([
      'DEMO-KARIR',
      'DEMO-LATIH',
      'KARIRHUB',
      'SIAPKERJA',
    ])
    expect(await screen.findByText('Siapkerja')).toBeInTheDocument()
  })
})

describe('accounts in bulk', () => {
  it('gives the ticked accounts a website role, then switches accounts off', async () => {
    const { dataSource } = setup()
    await dataSource.updateUser('6', { is_active: false })
    const user = userEvent.setup()
    renderRoute('/admin/users', { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Demo Penguji 1' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Penguji 2' }))
    let bar = screen.getByRole('region', { name: '2 dipilih' })
    // The website role comes first, as on every row.
    expect(within(bar).getByRole('combobox', { name: 'Yang Diubah' })).toHaveDisplayValue(
      'Peran di Situs',
    )
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Nilai Baru' }), 'Admin')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    // Every role change asks first, with what the role may do, as on the row.
    let ask = await screen.findByRole('alertdialog', { name: 'Ubah peran 2 Akun menjadi Admin?' })
    expect(within(ask).getByText(/Membuat dan mengelola semua proyek/)).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: 'Ubah Peran' }))
    expect(await screen.findByText('2 diubah')).toBeInTheDocument()
    const admins = (await dataSource.listUsers()).filter((u) => u.system_role === 'ADMIN')
    expect(admins.map((u) => u.display_name).sort()).toEqual(['Demo Penguji 1', 'Demo Penguji 2'])

    // Demo Pemantau is already switched off, so only Demo Penguji 1 changes.
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Penguji 1' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Pemantau' }))
    bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Yang Diubah' }), 'Akun')
    await user.selectOptions(
      within(bar).getByRole('combobox', { name: 'Nilai Baru' }),
      'Nonaktifkan',
    )
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    ask = await screen.findByRole('alertdialog', { name: 'Nonaktifkan 2 Akun?' })
    expect(within(ask).getByText(/keluar dari semua perangkat/)).toBeInTheDocument()
    await user.click(within(ask).getByRole('button', { name: 'Nonaktifkan' }))
    expect(await screen.findByText('1 diubah · 1 sudah sesuai')).toBeInTheDocument()
    const users = await dataSource.listUsers()
    expect(users.find((u) => u.id === '3')?.is_active).toBe(false)
    expect(users.find((u) => u.id === '4')?.is_active).toBe(true)
  })

  it('keeps the signed-in account as it is when accounts change together', async () => {
    const { dataSource } = setup()
    // A second Super Admin, so the server alone would let the own account be switched off.
    await dataSource.updateUser('2', { system_role: 'SUPER_ADMIN' })
    const user = userEvent.setup()
    renderRoute('/admin/users', { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Demo Admin' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Penguji 1' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(within(bar).getByRole('combobox', { name: 'Yang Diubah' }), 'Akun')
    await user.selectOptions(
      within(bar).getByRole('combobox', { name: 'Nilai Baru' }),
      'Nonaktifkan',
    )
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 2' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Nonaktifkan' }),
    )
    expect(await screen.findByText('1 diubah · 1 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/akun Anda sendiri/)).toBeInTheDocument()
    let users = await dataSource.listUsers()
    expect(users.find((u) => u.id === '1')?.is_active).toBe(true)
    expect(users.find((u) => u.id === '3')?.is_active).toBe(false)

    // A new website role leaves the own account alone too: it would cut this session short.
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Admin' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo QA Lead' }))
    const again = screen.getByRole('region', { name: '2 dipilih' })
    await user.selectOptions(
      within(again).getByRole('combobox', { name: 'Nilai Baru' }),
      'Pengguna',
    )
    await user.click(within(again).getByRole('button', { name: 'Terapkan ke 2' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Ubah Peran' }),
    )
    expect(await screen.findByText('1 diubah · 1 dilewati')).toBeInTheDocument()
    users = await dataSource.listUsers()
    expect(users.find((u) => u.id === '1')?.system_role).toBe('SUPER_ADMIN')
    expect(users.find((u) => u.id === '2')?.system_role).toBeNull()
  })

  it('deletes accounts after the typed count: retires one that worked, skips the own one', async () => {
    const { dataSource } = setup()
    const fresh = await dataSource.createUser({
      email: 'akun.baru@demo.invalid',
      display_name: 'Akun Baru',
    })
    // Demo Penguji 1 has test results, so the account is retired rather than removed.
    expect((await dataSource.getUserHistory('3')).removable).toBe(false)
    const user = userEvent.setup()
    renderRoute('/admin/users', { dataSource })
    for (const name of ['Akun Baru', 'Demo Penguji 1', 'Demo Admin']) {
      await user.click(await screen.findByRole('checkbox', { name: `Pilih ${name}` }))
    }
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 3 Akun?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText(/1 sudah punya riwayat kerja/)).toBeInTheDocument()
    expect(within(dialog).getByText(/akun Anda sendiri/)).toBeInTheDocument()
    const confirm = within(dialog).getByRole('button', { name: 'Hapus 2' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Ketik 3 untuk memastikan.'), '3')
    await user.click(confirm)
    expect(await screen.findByText('1 dihapus · 1 dinonaktifkan · 1 dilewati')).toBeInTheDocument()
    const left = (await dataSource.listUsers()).map((u) => u.id)
    expect(left).not.toContain(fresh.user.id)
    expect(left).not.toContain('3')
    expect(left).toContain('1')
  })
})

describe('project members in bulk', () => {
  it('removes the ticked members after the check names them', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/members`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Demo Penguji 1' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Demo Penguji 2' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    // Every member has the same task, so there is nothing to change together.
    expect(within(bar).queryByRole('combobox')).not.toBeInTheDocument()
    // Members are taken out, as with each row's Keluarkan; their accounts stay.
    await user.click(within(bar).getByRole('button', { name: 'Keluarkan Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Keluarkan 2 Anggota dari proyek ini?',
    })
    expect(await within(dialog).findByText('2 akan dikeluarkan.')).toBeInTheDocument()
    expect(within(dialog).getByText(/Riwayat pekerjaannya tetap tersimpan/)).toBeInTheDocument()
    expect(within(dialog).queryByText(/tidak bisa dikembalikan/)).not.toBeInTheDocument()
    const memberIds = () =>
      db.projects.find((p) => p.project_code === 'DEMO-KARIR')?.members.map((m) => m.userId)
    expect(memberIds()).toEqual(expect.arrayContaining(['3', '4']))
    await user.click(within(dialog).getByRole('button', { name: 'Keluarkan 2' }))
    expect(await screen.findByText('2 dikeluarkan')).toBeInTheDocument()
    expect(memberIds()).not.toContain('3')
    expect(memberIds()).not.toContain('4')
    await waitFor(() => expect(screen.queryByText('Demo Penguji 1')).not.toBeInTheDocument())
  })

  it('shows no checkboxes to a member who may not manage the team', async () => {
    const { db, dataSource } = setup({ superAdmin: false })
    const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
    project.members = project.members.map((m) =>
      m.userId === db.currentUserId ? { ...m, role: 'TESTER' as const } : m,
    )
    renderRoute(`${P}/members`, { dataSource })
    expect(await screen.findByText('Demo Penguji 1')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /^Pilih/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Banyak Sekaligus' })).not.toBeInTheDocument()
  })

  it('adds many members from pasted rows after a preview', async () => {
    const { db, dataSource } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/members`, { dataSource })
    await user.click(await screen.findByRole('tab', { name: 'Banyak Sekaligus' }))
    const rows = [
      'warga.baru@demo.invalid\tWarga Baru',
      'tanpa.nama@demo.invalid',
      'penguji1@demo.invalid',
      'WARGA.BARU@demo.invalid\tKembar',
    ].join('\n')
    await user.click(screen.getByRole('textbox', { name: 'Baris dari Excel' }))
    await user.paste(rows)
    await user.click(screen.getByRole('button', { name: 'Periksa' }))
    expect(await screen.findByText('1 siap · 3 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/belum punya akun; isi Nama untuk Akun Baru/)).toBeInTheDocument()
    expect(screen.getByText(/sama dengan baris lain di atasnya/)).toBeInTheDocument()
    const member = screen.getByRole('cell', { name: 'penguji1@demo.invalid' }).closest('tr')
    expect(within(member as HTMLElement).getByText(/sudah ada/)).toBeInTheDocument()
    // Nothing is added while checking.
    expect(db.users.some((u) => u.email === 'warga.baru@demo.invalid')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Tambah 1' }))
    expect(await screen.findByText('1 ditambahkan · 3 dilewati')).toBeInTheDocument()
    expect(await screen.findByText('Warga Baru')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Satu per Satu' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    // The tabs are free again once the rows are added.
    expect(screen.getByRole('tab', { name: 'Banyak Sekaligus' })).toBeEnabled()
    const newcomer = db.users.find((u) => u.email === 'warga.baru@demo.invalid')
    expect(
      db.projects
        .find((p) => p.project_code === 'DEMO-KARIR')
        ?.members.some((m) => m.userId === newcomer?.id),
    ).toBe(true)
  })
})
