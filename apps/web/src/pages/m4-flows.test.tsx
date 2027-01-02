import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb, type MockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { attachScreenshot } from '../test/files'
import { renderRoute } from '../test/render'

const P = '/projects/DEMO-KARIR'

function withDb(mutate?: (db: MockDb) => void, superAdmin = true) {
  const db = createMockDb()
  mutate?.(db)
  return { db, dataSource: createMockDataSource({ latencyMs: 0, db, superAdmin }) }
}

const mainBugs = (db: MockDb) => {
  const main = db.projects.find((p) => p.project_code === 'DEMO-KARIR')
  return db.defects.filter((d) => d.projectId === main?.id)
}

describe('reporting bugs (TB-BUG-001/002)', () => {
  it('reports a standalone bug from the bug list', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb()
    const next = String(mainBugs(db).length + 1).padStart(4, '0')
    const { router } = renderRoute(`${P}/bugs`, { dataSource })
    await user.click(await screen.findByRole('link', { name: 'Laporkan Masalah' }))
    await screen.findByRole('heading', { level: 1, name: 'Laporkan Masalah' })

    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Periksa kembali isian yang ditandai.')).toBeInTheDocument()
    // A problem always carries a screenshot or file.
    expect(
      screen.getByText('Lampirkan minimal satu foto atau berkas sebagai bukti.'),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/^Judul/), 'Foto profil gagal diunggah di Safari')
    await user.selectOptions(screen.getByLabelText(/^Sumber/), 'Laporan Pengguna')
    await attachScreenshot(user)
    expect(screen.queryByText('Lampirkan minimal satu foto atau berkas sebagai bukti.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText(`Masalah BUG-DKR-${next} dibuat.`)).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toMatch(/\/bugs\/\d+$/))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Foto profil gagal diunggah di Safari',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Dibuat dengan Status Baru Dilaporkan')).toBeInTheDocument()
  })

  it('reports another bug from an attempt, prefilled and linked, then returns to testing', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb()
    const run = db.runs.find((r) => r.run_code === 'RUN-S2-20261109')
    const rc = db.runCases.find(
      (x) => x.runId === run?.id && !db.executions.some((e) => e.runCaseId === x.id),
    )
    const { router } = renderRoute(`${P}/runs/${run?.id}/cases/${rc?.id}`, { dataSource })

    expect(
      await screen.findByText('Catat hasil uji dulu untuk melaporkan atau menautkan masalah.'),
    ).toBeInTheDocument()
    // As expected, yet something else caught the eye: that is reported from here.
    const result = screen.getByRole('group', { name: 'Hasil Uji' })
    await user.click(within(result).getByRole('radio', { name: 'Sesuai' }))
    await user.type(screen.getByLabelText(/^Hasil Aktual/), 'Halaman putih setelah klik Kirim')
    await attachScreenshot(user)
    await user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))
    await screen.findByText('Percobaan #1 tersimpan: Sesuai.')

    await user.click(
      await screen.findByRole('link', { name: 'Laporkan Masalah dari Percobaan #1' }),
    )
    expect(
      await screen.findByText(/^Masalah ini akan ditautkan ke RUN-S2-20261109/),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^Judul/)).toHaveValue('Halaman putih setelah klik Kirim')
    expect(screen.getByLabelText(/^Yang Terjadi/)).toHaveValue('Halaman putih setelah klik Kirim')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByText(/^Masalah BUG-DKR-\d{4} dibuat\.$/)).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toContain(`/cases/${rc?.id}`))
    const created = db.defects.at(-1)
    expect(created?.executionIds).toHaveLength(1)
    // The attempt's screenshot goes with the problem, without being uploaded again.
    expect(created?.files).toHaveLength(1)
    expect(
      await screen.findByText('Halaman putih setelah klik Kirim', { selector: 'span' }),
    ).toBeInTheDocument()
  })

  it('links an existing open bug to the latest attempt', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb()
    const attempt = db.executions.find((e) => {
      const rc = db.runCases.find((x) => x.id === e.runCaseId)
      return db.runs.some((r) => r.id === rc?.runId && r.run_code === 'RUN-S2-20261109')
    })
    const rc = db.runCases.find((x) => x.id === attempt?.runCaseId)
    const linkedHere = new Set(
      db.defects
        .filter((d) =>
          d.executionIds.some((id) => db.executions.find((e) => e.id === id)?.runCaseId === rc?.id),
        )
        .map((d) => d.id),
    )
    const target = mainBugs(db).find((d) => d.status_code === 'OPEN' && !linkedHere.has(d.id))
    renderRoute(`${P}/runs/${rc?.runId}/cases/${rc?.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Tautkan Masalah yang Ada' }))
    await user.click(await screen.findByRole('button', { name: `Tautkan ${target?.bug_code}` }))
    expect(
      await screen.findByText(new RegExp(`^Masalah ${target?.bug_code} ditautkan`)),
    ).toBeInTheDocument()
    const latest = db.executions
      .filter((e) => e.runCaseId === rc?.id)
      .sort((a, b) => b.attempt_number - a.attempt_number)[0]
    expect(target?.executionIds).toContain(latest?.id)
  })
})

describe('bug status workflow (TB-BUG-003/004)', () => {
  it('moves a bug forward with confirmation and needs a reason to reopen', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb()
    const bug = mainBugs(db).find((d) => d.status_code === 'OPEN')
    renderRoute(`${P}/bugs/${bug?.id}`, { dataSource })

    await user.click(await screen.findByRole('button', { name: 'Mulai Perbaiki' }))
    let dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Mulai Perbaiki' }))
    expect(
      await screen.findByText(`Status ${bug?.bug_code} sekarang: Sedang Diperbaiki.`),
    ).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Tandai Diperbaiki' }))
    dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByLabelText(/^Diperbaiki di Versi/), '1.1.1')
    await user.click(within(dialog).getByRole('button', { name: 'Tandai Diperbaiki' }))
    await screen.findByText(`Status ${bug?.bug_code} sekarang: Sudah Diperbaiki.`)
    expect(bug?.fixed_in_version).toBe('1.1.1')

    await user.click(await screen.findByRole('button', { name: 'Siap Diuji Ulang' }))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Siap Diuji Ulang' }))
    await screen.findByText(`Status ${bug?.bug_code} sekarang: Siap Diuji Ulang.`)

    await user.click(await screen.findByRole('button', { name: 'Buka Kembali' }))
    dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Buka Kembali' }))
    expect(await within(dialog).findByText('Wajib diisi')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/^Alasan/), 'Uji ulang #2 masih gagal')
    await user.click(within(dialog).getByRole('button', { name: 'Buka Kembali' }))
    await screen.findByText(`Status ${bug?.bug_code} sekarang: Muncul Lagi.`)
    expect(await screen.findByText('Uji ulang #2 masih gagal')).toBeInTheDocument()
    expect(bug?.history.map((h) => h.to).slice(-4)).toEqual([
      'IN_PROGRESS',
      'FIXED',
      'READY_FOR_RETEST',
      'REOPENED',
    ])
  })

  it('shows a legacy developer only their own fix steps and locks other fields', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb((d) => {
      d.currentUserId = '5'
      // An old DEVELOPER row that migration 0015 had not converted yet: still read only / limited.
      d.projects
        .find((p) => p.project_code === 'DEMO-KARIR')!
        .members.find((m) => m.userId === '5')!.role = 'DEVELOPER'
    }, false)
    const bug = mainBugs(db).find((d) => d.assignedTo === '5' && d.status_code === 'OPEN')
    if (!bug) throw new Error('no OPEN bug for the developer')
    renderRoute(`${P}/bugs/${bug.id}`, { dataSource })
    expect(await screen.findByRole('button', { name: 'Mulai Perbaiki' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tidak Akan Diperbaiki' })).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Ubah' }))
    expect(
      await screen.findByText('Sebagian kolom terkunci karena peran Anda tidak dapat mengubahnya.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^Judul/)).toBeDisabled()
    expect(screen.getByLabelText(/^Diperbaiki di Versi/)).toBeEnabled()
  })

  it('lets legacy viewers read only: no actions, no edit, no comment form', async () => {
    const { db, dataSource } = withDb((d) => {
      d.currentUserId = '6'
      // An old VIEWER row that migration 0015 had not converted yet: still read only / limited.
      d.projects
        .find((p) => p.project_code === 'DEMO-KARIR')!
        .members.find((m) => m.userId === '6')!.role = 'VIEWER'
    }, false)
    const bug = mainBugs(db).find((d) => d.status_code === 'OPEN')
    renderRoute(`${P}/bugs/${bug?.id}`, { dataSource })
    await screen.findByRole('heading', { level: 1, name: bug?.title })
    expect(screen.queryByRole('button', { name: 'Mulai Perbaiki' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ubah' })).toBeNull()
    expect(screen.queryByLabelText(/^Tulis Komentar/)).toBeNull()
  })

  it('posts a comment', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = withDb()
    const bug = mainBugs(db)[0]
    renderRoute(`${P}/bugs/${bug?.id}`, { dataSource })
    await user.type(await screen.findByLabelText(/^Tulis Komentar/), 'Sudah dicek di staging.')
    await user.click(screen.getByRole('button', { name: 'Kirim Komentar' }))
    expect(await screen.findByText('Komentar terkirim.')).toBeInTheDocument()
    expect(
      await screen.findByText('Sudah dicek di staging.', { selector: 'p' }),
    ).toBeInTheDocument()
  })
})
