import { suggestMapping } from '@testboard/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { filesChecked, pngFile, publicReportFiles } from '../test/files'
import { renderRoute } from '../test/render'

/**
 * Hapus Sekaligus on Bug Reporting and the lists around it (ADR 0032, owner's request of
 * 1 Jan 2027): ticked problems, everything a filter matches, public reports, files, import
 * jobs and comments. The dialog checks first and names what stays and why; the report after
 * it is the only outcome on screen.
 */
const CODE = 'DEMO-KARIR'
const P = `/projects/${CODE}`

/** The Admin by default; another member when `userId` is given (not a website Admin). */
function setup(options: { userId?: string } = {}) {
  const db = createMockDb()
  if (options.userId) db.currentUserId = options.userId
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: !options.userId })
  const project = db.projects.find((p) => p.project_code === CODE)!
  return { db, dataSource, project }
}

/** The table and the phone cards both render in jsdom; take the first checkbox. */
const checkbox = (label: string) =>
  screen.getAllByRole('checkbox', { name: label })[0] as HTMLElement

const IMPORT_HEADER =
  'case_code,module_code,suite_name,category,title,requirement_refs,priority_code,test_type_code,actor_label,preconditions,test_steps_text,expected_result,source_locale,source_document,result_status,tester_name,tested_at'
const importFile = (name: string, rows: string[]) =>
  new File([[IMPORT_HEADER, ...rows].join('\n')], name, { type: 'text/csv' })

describe('Bug Reporting in bulk', () => {
  it('deletes the ticked problems after checking what would happen', async () => {
    const { db, dataSource } = setup()
    const [a, b] = (await dataSource.listDefects(CODE)).data
    const user = userEvent.setup()
    renderRoute(`${P}/bugs`, { dataSource })
    await screen.findAllByText(a!.bug_code)
    await user.click(checkbox(`Pilih ${a!.bug_code}`))
    await user.click(checkbox(`Pilih ${b!.bug_code}`))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Masalah?' })
    expect(await within(dialog).findByText('2 akan dihapus.')).toBeInTheDocument()
    // The check changes nothing.
    expect(db.defects.some((d) => d.id === a!.id)).toBe(true)
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 2' }))
    expect(await screen.findByText('2 dihapus')).toBeInTheDocument()
    expect(db.defects.some((d) => d.id === a!.id || d.id === b!.id)).toBe(false)
    await waitFor(() => expect(screen.queryAllByText(a!.bug_code)).toHaveLength(0))
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('shows one outcome at a time: a change replaces the delete report, a delete the change', async () => {
    const { dataSource } = setup()
    const [a, b, c] = (await dataSource.listDefects(CODE)).data
    const user = userEvent.setup()
    renderRoute(`${P}/bugs`, { dataSource })
    await screen.findAllByText(a!.bug_code)

    await user.click(checkbox(`Pilih ${a!.bug_code}`))
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Masalah?' })
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 1' }))
    const deleted = '1 dihapus'
    expect(await screen.findByText(deleted)).toBeInTheDocument()

    await user.click(checkbox(`Pilih ${b!.bug_code}`))
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.selectOptions(within(bar).getByLabelText('Yang Diubah'), 'Tingkat Dampak')
    await user.selectOptions(within(bar).getByLabelText('Nilai Baru'), 'Kritis')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 1' }))
    // One problem, so the report is one part: changed, or already so.
    const changed = /^(1 diubah|0 diubah · 1 sudah sesuai)$/
    expect(await screen.findByText(changed)).toBeInTheDocument()
    expect(screen.queryByText(deleted)).toBeNull()

    await user.click(checkbox(`Pilih ${c!.bug_code}`))
    await user.click(screen.getByRole('button', { name: 'Hapus Sekaligus' }))
    const again = await screen.findByRole('alertdialog', { name: 'Hapus 1 Masalah?' })
    expect(screen.queryByText(changed)).toBeNull()
    await user.click(within(again).getByRole('button', { name: 'Batal' }))
  })

  it('selects every problem the filter matches, over several pages, and deletes them', async () => {
    const { db, dataSource, project } = setup()
    const base = db.defects.find((d) => d.projectId === project.id)!
    for (let n = 1; n <= 30; n += 1) {
      db.defects.push({
        ...structuredClone(base),
        id: String(990_000 + n),
        bug_code: `BUG-DKR-9${String(n).padStart(3, '0')}`,
        title: `Uji hapus massal ${n}`,
        comments: [],
        executionIds: [],
        files: [],
      })
    }
    const others = db.defects.filter((d) => d.projectId === project.id).length - 30
    const user = userEvent.setup()
    renderRoute(`${P}/bugs?q=${encodeURIComponent('hapus massal')}`, { dataSource })
    // 25 on the first page (the table and the cards each have a checkbox).
    const boxes = await screen.findAllByRole('checkbox', { name: /^Pilih BUG-DKR-9\d{3}$/ })
    expect(boxes).toHaveLength(50)
    await user.click(boxes[0]!)
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Pilih Semua 30 Hasil Saringan' }))
    const all = await screen.findByRole('region', { name: '30 dipilih' })
    expect(within(all).getByText('Semua 30 hasil saringan terpilih.')).toBeInTheDocument()
    await user.click(within(all).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 30 Masalah?' })
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 30' }))
    expect(await screen.findByText('30 dihapus')).toBeInTheDocument()
    expect(db.defects.some((d) => d.title.startsWith('Uji hapus massal'))).toBe(false)
    expect(db.defects.filter((d) => d.projectId === project.id)).toHaveLength(others)
  })

  it('throws away several public reports together', async () => {
    const { db, dataSource, project } = setup()
    db.bugReporting.find((b) => b.projectId === project.id)!.accept_reports = true
    const files = await publicReportFiles(dataSource, CODE)
    for (const title of ['Laporan uji coba pertama', 'Laporan uji coba kedua']) {
      await dataSource.sendPublicBugReport(CODE, {
        title,
        description: 'Hanya mencoba formulir publik.',
        consent: true,
        files,
      })
    }
    const sent = await dataSource.listPublicReports(CODE)
    expect(sent).toHaveLength(2)
    const user = userEvent.setup()
    renderRoute(`${P}/bugs?tab=laporan`, { dataSource })
    // Each report also lists the other as a similar one.
    await screen.findAllByText('Laporan uji coba pertama')
    expect(screen.getByRole('checkbox', { name: `Pilih ${sent[0]!.bug_code}` })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Semua' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    // Thrown away, as each report's own Buang Laporan does.
    await user.click(within(bar).getByRole('button', { name: 'Buang Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Buang 2 Laporan Publik?' })
    expect(await within(dialog).findByText('2 akan dibuang.')).toBeInTheDocument()
    expect(
      within(dialog).getByText(/laporan iseng, uji coba, atau salah tempat/),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Yang dibuang tidak bisa dikembalikan.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Buang 2' }))
    expect(await screen.findByText('2 dibuang')).toBeInTheDocument()
    expect(await screen.findByText('Tidak ada laporan publik yang menunggu.')).toBeInTheDocument()
    expect(db.defects.some((d) => sent.some((s) => s.id === d.id))).toBe(false)
  })
})

describe('Foto & Bukti in bulk', () => {
  it('deletes files, skipping one still used as evidence', async () => {
    const { db, dataSource, project } = setup()
    const used = (await dataSource.uploadFile(CODE, pngFile('dipakai.png'))).files[0]!
    const loose = (await dataSource.uploadFile(CODE, pngFile('lepas.png'))).files[0]!
    await filesChecked()
    const defect = db.defects.find((d) => d.projectId === project.id)!
    await dataSource.attachDefectFiles(CODE, defect.id, [{ file_id: used.id }])
    const user = userEvent.setup()
    renderRoute(`${P}/evidence`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih dipakai.png' }))
    await user.click(screen.getByRole('checkbox', { name: 'Pilih lepas.png' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Berkas?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText(/masih dipakai sebagai bukti/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus · 1 dilewati')).toBeInTheDocument()
    expect(screen.getByText(/masih dipakai sebagai bukti/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('lepas.png')).toBeNull())
    expect(db.files.find((f) => f.id === loose.id)?.deleted).toBe(true)
    expect(db.files.find((f) => f.id === used.id)?.deleted).toBeFalsy()
  })
})

describe('Riwayat Impor in bulk', () => {
  it('deletes import jobs, keeping an applied one as history', async () => {
    const { dataSource } = setup()
    await dataSource.recordDevFeatures(CODE, {
      features: [{ module_code: 'IMPOR', name: 'Impor' }],
    })
    const applied = await dataSource.uploadImport(
      CODE,
      importFile('diterapkan.csv', [
        'IMP-001,IMPOR,Suite Impor,,Unggah file dengan benar,,,,,,1. Unggah,File tersimpan,id,,,,',
        'IMP-002,IMPOR,Suite Impor,,Tolak file terlalu besar,,,,,,1. Unggah,Pesan galat,id,,,,',
      ]),
    )
    await dataSource.configureImport(CODE, applied.id, {
      sheets: [
        {
          name: 'CSV',
          header_row: 1,
          mapping: suggestMapping(applied.sheets[0]?.header_cells ?? []),
        },
      ],
    })
    await dataSource.commitImport(CODE, applied.id)
    await waitFor(async () =>
      expect((await dataSource.getImport(CODE, applied.id)).status_code).toBe('COMPLETED'),
    )
    await dataSource.uploadImport(
      CODE,
      importFile('belum-diterapkan.csv', [
        'IMP-003,IMPOR,Suite Impor,,Ganti foto profil,,,,,,1. Unggah,Foto berganti,id,,,,',
      ]),
    )
    const user = userEvent.setup()
    renderRoute(`${P}/imports`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Semua di Halaman Ini' }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Riwayat Impor?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(
      within(dialog).getByText(/sudah diterapkan, jadi disimpan sebagai riwayat/),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus · 1 dilewati')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('belum-diterapkan.csv')).toBeNull())
    const left = await dataSource.listImports(CODE)
    expect(left.data.map((job) => job.original_filename)).toEqual(['diterapkan.csv'])
  })
})

describe('Komentar in bulk', () => {
  it('lets an Admin delete several comments on a problem at once', async () => {
    const { db, dataSource, project } = setup()
    const defect = db.defects.find((d) => d.projectId === project.id && d.comments.length > 0)!
    await dataSource.addDefectComment(CODE, defect.id, 'Catatan tambahan dari Admin.')
    const total = db.defects.find((d) => d.id === defect.id)!.comments.length
    const user = userEvent.setup()
    renderRoute(`${P}/bugs/${defect.id}`, { dataSource })
    await screen.findByText('Catatan tambahan dari Admin.')
    // An Admin may delete every comment, the writer's own and everyone else's.
    expect(screen.getAllByRole('checkbox', { name: /^Pilih Komentar / })).toHaveLength(total)
    await user.click(screen.getByRole('checkbox', { name: 'Pilih Semua' }))
    const bar = screen.getByRole('region', { name: `${total} dipilih` })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: `Hapus ${total} Komentar?` })
    await user.click(await within(dialog).findByRole('button', { name: `Hapus ${total}` }))
    expect(await screen.findByText(new RegExp(`${total} dihapus`))).toBeInTheDocument()
    expect(await screen.findByText('Belum ada komentar.')).toBeInTheDocument()
    expect(db.defects.find((d) => d.id === defect.id)?.comments).toEqual([])
  })

  it('gives a Pengguna a checkbox only beside their own comments', async () => {
    const { db, dataSource, project } = setup({ userId: '3' })
    const defect = db.defects.find(
      (d) =>
        d.projectId === project.id &&
        d.comments.length > 0 &&
        d.comments.every((c) => c.authorId !== '3'),
    )!
    const others = defect.comments.length
    await dataSource.addDefectComment(CODE, defect.id, 'Catatan dari penguji.')
    const user = userEvent.setup()
    renderRoute(`${P}/bugs/${defect.id}`, { dataSource })
    await screen.findByText('Catatan dari penguji.')
    const own = screen.getAllByRole('checkbox', { name: /^Pilih Komentar / })
    expect(own).toHaveLength(1)
    expect(own[0]).toHaveAccessibleName(/^Pilih Komentar Demo Penguji 1\s· /)
    await user.click(own[0]!)
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Komentar?' })
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Catatan dari penguji.')).toBeNull())
    // Nothing left that is theirs to delete: no checkboxes, and the other comments stay.
    expect(screen.queryAllByRole('checkbox', { name: /^Pilih Komentar / })).toHaveLength(0)
    expect(screen.queryByRole('checkbox', { name: 'Pilih Semua' })).toBeNull()
    expect(db.defects.find((d) => d.id === defect.id)?.comments).toHaveLength(others)
  })
})
