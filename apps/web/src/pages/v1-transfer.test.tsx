import type { TransferOutcome, TransferPreview } from '@testboard/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * "Unduh / Impor" (ADR 0022) and "Data pribadi" (ADR 0023) in the demo data. Imports need the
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
      messages: [{ level: 'info', code: 'NEW_FEATURE', value: 'CARI' }],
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
    const check = vi.spyOn(dataSource, 'previewImport').mockResolvedValue(preview)
    const apply = vi.spyOn(dataSource, 'applyImport').mockResolvedValue(outcome)
    const cycle = db.cycles.find((c) => c.projectId === project.id)!
    renderRoute(`/projects/${project.project_code}/fase/${cycle.id}`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor skenario/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor skenario' })
    await user.click(within(dialog).getByRole('button', { name: 'Periksa berkas' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Pilih berkasnya dulu.')
    await user.upload(
      within(dialog).getByLabelText(/Berkas \(\.xlsx/),
      new File(['x'], 'skenario.xlsx'),
    )
    await user.click(within(dialog).getByRole('button', { name: 'Periksa berkas' }))

    expect(await within(dialog).findByText('Ditambah: 1')).toBeInTheDocument()
    expect(within(dialog).getByText('Bermasalah: 1')).toBeInTheDocument()
    expect(within(dialog).getByText('Fitur baru akan dibuat: CARI')).toBeInTheDocument()
    expect(within(dialog).getByText('Judul wajib diisi (minimal 3 huruf).')).toBeInTheDocument()
    // Unchanged rows stay out of the way until asked for.
    expect(within(dialog).queryByText('UAT-ADM-003')).not.toBeInTheDocument()
    await user.click(within(dialog).getByLabelText('Tampilkan yang tidak berubah'))
    expect(within(dialog).getByText('UAT-ADM-003')).toBeInTheDocument()
    expect(check).toHaveBeenCalledWith(
      project.project_code,
      'scenarios',
      expect.any(File),
      { cycle: cycle.id },
      expect.anything(),
    )

    await user.click(within(dialog).getByRole('button', { name: 'Terapkan' }))
    expect(await screen.findByText('1 ditambah, 1 diperbarui, 1 gagal.')).toBeInTheDocument()
    expect(apply).toHaveBeenCalledWith(project.project_code, 'scenarios', preview.token, {
      cycle: cycle.id,
    })
  })

  it('asks for the name of a new UAT before importing old results into it', async () => {
    const user = userEvent.setup()
    const { dataSource, project } = setup()
    const check = vi
      .spyOn(dataSource, 'previewImport')
      .mockResolvedValue({ ...preview, kind: 'results' })
    renderRoute(`/projects/${project.project_code}/test-cases`, { dataSource })

    await user.click(await screen.findByText('Unduh / Impor'))
    await user.click(screen.getByRole('button', { name: /Impor hasil uji/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor hasil uji' })
    await user.upload(
      within(dialog).getByLabelText(/Berkas \(\.xlsx/),
      new File(['x'], 'hasil.csv'),
    )
    await user.click(within(dialog).getByLabelText(/UAT baru/))
    await user.click(within(dialog).getByRole('button', { name: 'Periksa berkas' }))
    expect(check).not.toHaveBeenCalled()
    await user.type(within(dialog).getByLabelText(/Nama UAT baru/), 'UAT Oktober')
    await user.click(within(dialog).getByRole('button', { name: 'Periksa berkas' }))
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
    await user.click(screen.getByRole('button', { name: /Impor masalah/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Impor masalah' })
    await user.upload(within(dialog).getByLabelText(/Berkas \(\.xlsx/), new File(['x'], 'm.xlsx'))
    await user.click(within(dialog).getByRole('button', { name: 'Periksa berkas' }))
    // The demo has no server to read workbooks.
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Impor perlu server')
  })
})

describe('Data pribadi', () => {
  it('erases the personal data of one e-mail after a confirmation', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    const execution = db.executions[0]!
    execution.reporterName = 'Warga Penguji'
    execution.reporterEmail = 'warga@contoh.invalid'
    renderRoute('/admin/privacy', { dataSource })

    await user.type(await screen.findByLabelText(/^Email/), 'warga@contoh.invalid')
    await user.click(screen.getByRole('button', { name: 'Cari' }))
    const results = (await screen.findByText('Hasil uji sebagai pelapor')).closest('div')!
    expect(results).toHaveTextContent('1')
    await user.click(screen.getByRole('button', { name: 'Hapus data pribadi ini' }))
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Hapus data pribadi warga@contoh.invalid?',
    })
    expect(confirm).toHaveTextContent('tidak bisa dibatalkan')
    await user.click(within(confirm).getByRole('button', { name: 'Hapus data pribadi ini' }))

    expect(await screen.findByText('Data pribadi sudah dihapus')).toBeInTheDocument()
    expect(screen.getByText(/w\*\*\*@contoh\.invalid/)).toBeInTheDocument()
    expect(execution).toMatchObject({ reporterName: 'Data dihapus', reporterEmail: null })
  })
})
