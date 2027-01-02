import type { TransferOutcome, TransferPreview } from '@testboard/shared'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * "Unduh / Impor" (ADR 0022) and "Data Pribadi" (ADR 0023) in the demo data. Imports need the
 * server, so their preview and apply are stubbed with what the server answers.
 */
function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const project = db.projects.find((p) => p.project_code === 'DEMO-KARIR')!
  return { db, dataSource, project }
}

const preview: TransferPreview = {
  kind: 'scenarios',
  token: '00000000-0000-4000-8000-000000000000',
  filename: 'skenario.xlsx',
  counts: { CREATE: 1, UPDATE: 1, UNCHANGED: 3, SKIP: 0, ERROR: 1 },
  files: { linked: 2, uploaded: 0, missing: 1 },
  held_features: [],
  rows: [
    {
      sheet: 'Skenario',
      row: 2,
      action: 'UPDATE',
      label: 'UAT-ADM-001 · Admin menyetujui lowongan baru',
      messages: [],
    },
    {
      sheet: 'Skenario',
      row: 3,
      action: 'CREATE',
      label: 'Cari loker',
      messages: [],
    },
    {
      sheet: 'Skenario',
      row: 4,
      action: 'ERROR',
      label: '-',
      messages: [{ level: 'error', code: 'TITLE_REQUIRED' }],
    },
    { sheet: 'Skenario', row: 5, action: 'UNCHANGED', label: 'UAT-ADM-003', messages: [] },
  ],
}

/** The same file while its Fitur CARI is not recorded in Pengembangan yet (ADR 0030). */
const held: TransferPreview = {
  ...preview,
  counts: { ...preview.counts, CREATE: 0, SKIP: 1 },
  held_features: [{ module_code: 'CARI', name: 'Pencarian Loker', rows: 1 }],
  rows: preview.rows.map((row) =>
    row.label === 'Cari loker'
      ? {
          ...row,
          action: 'SKIP',
          messages: [{ level: 'warning', code: 'FEATURE_NOT_RECORDED', value: 'CARI' }],
        }
      : row,
  ),
}

/** The five numbers of the preview, as they are read out. */
const countsOf = async (dialog: HTMLElement) =>
  within(await within(dialog).findByRole('list', { name: 'Ringkasan' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

describe('Unduh / Impor', () => {
  afterEach(() => vi.restoreAllMocks())

  it('downloads the scenarios of a Fase as Excel', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:unduh')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const exportData = vi.spyOn(dataSource, 'exportProjectData')
    const cycle = db.cycles.find((c) => c.projectId === project.id)!
    renderRoute(`/projects/${project.project_code}/fase/${cycle.id}`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Skenario \(Excel\)/ }))
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(exportData).toHaveBeenCalledWith(
      project.project_code,
      'scenarios',
      expect.objectContaining({ format: 'xlsx', cycle: cycle.id, locale: 'id' }),
    )
    expect(exportData.mock.calls[0]?.[2].link_base).toMatch(/^http/)
    expect(await screen.findByText(/sudah diunduh/)).toBeInTheDocument()
  })

  it('imports after a preview that says what would change', async () => {
    const user = userEvent.setup()
    const { db, dataSource, project } = setup()
    const outcome: TransferOutcome = {
      kind: 'scenarios',
      counts: { CREATE: 1, UPDATE: 1, UNCHANGED: 3, SKIP: 0, ERROR: 1 },
      files: { linked: 2, uploaded: 0, missing: 1 },
    }
    const check = vi
      .spyOn(dataSource, 'previewImport')
      .mockResolvedValueOnce(held)
      .mockResolvedValue(preview)
    const apply = vi.spyOn(dataSource, 'applyImport').mockResolvedValue(outcome)
    const cycle = db.cycles.find((c) => c.projectId === project.id)!
    renderRoute(`/projects/${project.project_code}/fase/${cycle.id}`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor Skenario/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor Skenario' })
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Pilih berkasnya dulu.')
    await user.upload(
      within(dialog).getByLabelText(/Berkas \(\.xlsx/),
      new File(['x'], 'skenario.xlsx'),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))

    // A Fitur that is not recorded yet holds its rows; recording it checks the file again.
    // The held row is skipped for now, like the server says; the broken row stays a problem.
    expect(await countsOf(dialog)).toEqual([
      '0 Ditambah',
      '1 Diperbarui',
      '3 Tidak Berubah',
      '1 Dilewati',
      '1 Bermasalah',
    ])
    expect(within(dialog).getByText('Ada Fitur yang Belum Tercatat')).toBeVisible()
    expect(within(dialog).getByText(/^1 baris ditahan karena memakai Fitur/)).toBeVisible()
    expect(
      within(within(dialog).getByRole('list', { name: 'Fitur yang Belum Tercatat' })).getByText(
        'CARI · Pencarian Loker',
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'Fitur "CARI" belum tercatat di Pengembangan; baris ini ditahan dulu.',
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Catat di Pengembangan' }))
    const record = await screen.findByRole('dialog', { name: 'Catat Fitur di Pengembangan' })
    // In place of the import dialog, never on top of it.
    expect(screen.queryByRole('dialog', { name: 'Impor Skenario' })).toBeNull()
    expect(within(record).getByLabelText(/^Nama Fitur CARI/)).toHaveValue('Pencarian Loker')
    expect(within(record).getByText('1 baris menunggu Fitur ini.')).toBeInTheDocument()
    await user.click(within(record).getByRole('button', { name: 'Catat 1 Fitur' }))
    expect(
      await screen.findByText('1 Fitur dicatat di Pengembangan. Berkas diperiksa lagi.'),
    ).toBeInTheDocument()
    expect(db.modules.find((m) => m.module_code === 'CARI')).toMatchObject({
      name: 'Pencarian Loker',
    })
    const again = await screen.findByRole('dialog', { name: 'Impor Skenario' })
    await waitFor(() => expect(check).toHaveBeenCalledTimes(2))
    await waitFor(async () =>
      expect(await countsOf(again)).toEqual([
        '1 Ditambah',
        '1 Diperbarui',
        '3 Tidak Berubah',
        '0 Dilewati',
        '1 Bermasalah',
      ]),
    )
    expect(within(again).queryByText('Ada Fitur yang Belum Tercatat')).toBeNull()
    expect(within(again).getByText('Judul wajib diisi (minimal 3 huruf).')).toBeInTheDocument()
    // Unchanged rows stay out of the way until asked for.
    expect(within(again).queryByText('UAT-ADM-003')).not.toBeInTheDocument()
    await user.click(within(again).getByLabelText('Tampilkan yang Tidak Berubah'))
    expect(within(again).getByText('UAT-ADM-003')).toBeInTheDocument()
    expect(check).toHaveBeenCalledWith(
      project.project_code,
      'scenarios',
      expect.any(File),
      { cycle: cycle.id },
      expect.anything(),
    )

    await user.click(within(again).getByRole('button', { name: 'Terapkan' }))
    expect(await screen.findByText('1 ditambah, 1 diperbarui, 1 gagal.')).toBeInTheDocument()
    expect(apply).toHaveBeenCalledWith(
      project.project_code,
      'scenarios',
      preview.token,
      { cycle: cycle.id },
      expect.any(Function),
    )
  })

  it('shows how far a big import is while the server carries on with it', async () => {
    const user = userEvent.setup()
    const { dataSource, project } = setup()
    const outcome: TransferOutcome = {
      kind: 'bugs',
      counts: { CREATE: 6, UPDATE: 0, UNCHANGED: 0, SKIP: 0, ERROR: 0 },
      files: { linked: 0, uploaded: 9, missing: 0 },
    }
    vi.spyOn(dataSource, 'previewImport').mockResolvedValue({
      ...preview,
      kind: 'bugs',
      filename: 'masalah.zip',
    })
    let finish!: () => void
    let report!: (done: number, total: number) => void
    vi.spyOn(dataSource, 'applyImport').mockImplementation(
      (_code, _kind, _token, _options, onProgress) =>
        new Promise<TransferOutcome>((resolve) => {
          report = (done, total) => onProgress?.(done, total)
          finish = () => resolve(outcome)
        }),
    )
    renderRoute(`/projects/${project.project_code}/bugs`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor Masalah/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor Masalah' })
    await user.upload(
      within(dialog).getByLabelText(/Berkas \(\.xlsx/),
      new File(['x'], 'masalah.zip'),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))
    await user.click(await within(dialog).findByRole('button', { name: 'Terapkan' }))

    // A quick import shows no notice; once the server carries on, the notice and the count show.
    expect(within(dialog).queryByRole('status')).toBeNull()
    act(() => report(0, 6))
    expect(await within(dialog).findByRole('status')).toHaveTextContent(
      'Berkas ini besar, jadi penerapannya dilanjutkan di server',
    )
    act(() => report(4, 6))
    const bar = within(dialog).getByRole('progressbar', { name: 'Menerapkan' })
    expect(bar).toHaveAttribute('aria-valuenow', '4')
    expect(bar).toHaveAttribute('aria-valuetext', '4 dari 6 baris')
    expect(within(dialog).getByText(/^Sedang diterapkan\./)).toBeVisible()
    expect(within(dialog).queryByText(/^Belum ada yang disimpan/)).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Menerapkan' })).toBeDisabled()
    // Nothing else on the dialog takes the progress off the screen meanwhile.
    expect(within(dialog).getByRole('button', { name: 'Pilih Berkas Lain' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Batal' })).toBeDisabled()
    act(() => finish())
    expect(await screen.findByText('6 ditambah, 0 diperbarui, 0 gagal.')).toBeInTheDocument()
  })

  it('asks for the name of a new UAT before importing old results into it', async () => {
    const user = userEvent.setup()
    const { dataSource, project } = setup()
    const check = vi
      .spyOn(dataSource, 'previewImport')
      .mockResolvedValue({ ...preview, kind: 'results' })
    renderRoute(`/projects/${project.project_code}/test-cases`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor Hasil Uji/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor Hasil Uji' })
    await user.upload(
      within(dialog).getByLabelText(/Berkas \(\.xlsx/),
      new File(['x'], 'hasil.csv'),
    )
    await user.click(within(dialog).getByLabelText(/UAT Baru/))
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))
    expect(check).not.toHaveBeenCalled()
    await user.type(within(dialog).getByLabelText(/Nama UAT Baru/), 'UAT Oktober')
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))
    await waitFor(() =>
      expect(check).toHaveBeenCalledWith(
        project.project_code,
        'results',
        expect.any(File),
        { destination: 'NEW_UAT', uat_name: 'UAT Oktober' },
        expect.anything(),
      ),
    )
  })

  it('explains why a file cannot be read', async () => {
    const user = userEvent.setup()
    const { dataSource, project } = setup()
    renderRoute(`/projects/${project.project_code}/bugs`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor Masalah/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor Masalah' })
    await user.upload(within(dialog).getByLabelText(/Berkas \(\.xlsx/), new File(['x'], 'm.xlsx'))
    await user.click(within(dialog).getByRole('button', { name: 'Periksa Berkas' }))
    // The demo has no server to read workbooks.
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Impor perlu server')
  })
})

describe('Data Pribadi', () => {
  it('erases the personal data of one e-mail after a confirmation', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const execution = db.executions[0]!
    execution.reporterName = 'Warga Penguji'
    execution.reporterEmail = 'warga@contoh.invalid'
    renderRoute('/admin/privacy', { dataSource })

    await user.type(await screen.findByLabelText(/^Email/), 'warga@contoh.invalid')
    await user.click(screen.getByRole('button', { name: 'Cari' }))
    const results = (await screen.findByText('Hasil Uji sebagai Pelapor')).closest('div')!
    expect(results).toHaveTextContent('1')
    await user.click(screen.getByRole('button', { name: 'Hapus Data Pribadi Ini' }))
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Hapus Data Pribadi warga@contoh.invalid?',
    })
    expect(confirm).toHaveTextContent('tidak bisa dibatalkan')
    await user.click(within(confirm).getByRole('button', { name: 'Hapus Data Pribadi Ini' }))

    expect(await screen.findByText('Data Pribadi Sudah Dihapus')).toBeInTheDocument()
    expect(screen.getByText(/w\*\*\*@contoh\.invalid/)).toBeInTheDocument()
    expect(execution).toMatchObject({ reporterName: 'Data dihapus', reporterEmail: null })
  })
})
