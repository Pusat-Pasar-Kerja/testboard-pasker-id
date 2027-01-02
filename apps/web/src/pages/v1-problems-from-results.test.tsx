import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { attachScreenshot, filesChecked, pngFile } from '../test/files'
import { renderRoute } from '../test/render'

/**
 * One list for every problem (ADR 0033): a "Tidak Sesuai" result of a signed-in tester goes
 * into Bug Reporting by itself, next to what the tables and the public send.
 */
const P = '/projects/DEMO-KARIR'

function setup() {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const run = db.runs.find((r) => r.run_code === 'RUN-S2-20261109')!
  const rc = db.runCases.find(
    (x) => x.runId === run.id && !db.executions.some((e) => e.runCaseId === x.id),
  )!
  return { db, dataSource, run, rc }
}

async function fail(user: UserEvent, what: string) {
  const result = await screen.findByRole('group', { name: 'Hasil Uji' })
  await user.click(within(result).getByRole('radio', { name: 'Tidak Sesuai' }))
  await user.type(screen.getByLabelText(/^Hasil Aktual/), what)
}
const save = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Simpan Hasil' }))

describe('a result that is a problem', () => {
  it('becomes one problem; failing again joins it unless the tester says it is another', async () => {
    const user = userEvent.setup()
    const { db, dataSource, run, rc } = setup()
    renderRoute(`${P}/runs/${run.id}/cases/${rc.id}`, { dataSource })
    const before = db.defects.length

    await fail(user, 'Tombol kirim tidak merespons')
    const where = screen.getByRole('region', { name: 'Masuk ke Bug Reporting' })
    expect(where).toHaveTextContent(/otomatis dicatat/)
    await attachScreenshot(user, 'pertama.png')
    await save(user)
    await screen.findByText(/^Percobaan #1 tersimpan: Tidak Sesuai\. Masalah BUG-/)
    expect(db.defects).toHaveLength(before + 1)
    const bug = db.defects.at(-1)!
    expect(bug).toMatchObject({
      source_kind: 'UAT',
      status_code: 'OPEN',
      executionIds: [db.executions.at(-1)!.id],
    })
    // It also shows on this page, under the problems of the scenario.
    expect(await screen.findByRole('link', { name: new RegExp(bug.bug_code) })).toBeInTheDocument()

    // Tried again, still wrong: the open problem of this scenario is chosen from the start.
    await fail(user, 'Masih tidak merespons')
    const choice = await screen.findByRole('radio', {
      name: new RegExp(`Sama dengan ${bug.bug_code}`),
    })
    expect(choice).toBeChecked()
    await attachScreenshot(user, 'kedua.png')
    await save(user)
    await screen.findByText(
      `Percobaan #2 tersimpan: Tidak Sesuai. Ditambahkan ke masalah ${bug.bug_code}.`,
    )
    expect(db.defects).toHaveLength(before + 1)
    expect(bug.executionIds).toHaveLength(2)

    // A different problem in the same scenario: its own row, with its own title.
    await fail(user, 'Sekarang halamannya putih')
    await user.click(await screen.findByRole('radio', { name: 'Masalah Baru' }))
    await attachScreenshot(user, 'ketiga.png')
    await save(user)
    await screen.findByText(/^Percobaan #3 tersimpan: Tidak Sesuai\. Masalah BUG-/)
    expect(db.defects).toHaveLength(before + 2)
    expect(db.defects.at(-1)!.title).toBe(`${bug.title}: Sekarang halamannya putih`)
  })

  it('goes in when the page shows an error too, with its reason in words', async () => {
    const user = userEvent.setup()
    const { db, dataSource, run, rc } = setup()
    renderRoute(`${P}/runs/${run.id}/cases/${rc.id}`, { dataSource })
    const before = db.defects.length
    const result = await screen.findByRole('group', { name: 'Hasil Uji' })
    await user.click(within(result).getByRole('radio', { name: 'Tidak Bisa Dicoba' }))
    expect(screen.queryByRole('region', { name: 'Masuk ke Bug Reporting' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Halaman error atau tidak bisa dibuka' }))
    expect(screen.getByRole('region', { name: 'Masuk ke Bug Reporting' })).toBeInTheDocument()
    await attachScreenshot(user)
    await save(user)
    await screen.findByText(/^Percobaan #1 tersimpan: Tidak Bisa Dicoba\. Masalah BUG-/)
    expect(db.defects).toHaveLength(before + 1)
    expect(db.defects.at(-1)!.actual_behavior).toBe('Halaman error atau tidak bisa dibuka')
  })
})

describe('the public form and the Admin behind it', () => {
  it('offers only the ticked features; the Admin starts with all of them', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    // A project that opened its form before there was anything to tick.
    const reporting = db.bugReporting.find((b) => b.projectId === '1')!
    reporting.accept_reports = true
    reporting.report_features = null
    const names = db.modules.filter((m) => m.projectId === '1').map((m) => m.name)
    const view = renderRoute(`${P}/bugs?tab=publik`, { dataSource })

    const list = await screen.findByRole('group', { name: 'Fitur yang Bisa Dipilih Publik' })
    for (const name of names) {
      expect(within(list).getByRole('checkbox', { name })).toBeChecked()
    }
    expect(
      within(list).getByText(`${names.length} dari ${names.length} Fitur dicentang`),
    ).toBeInTheDocument()
    // Suggested, not saved yet: the button is ready although nothing was touched.
    const button = screen.getByRole('button', { name: 'Simpan Tampilan Publik' })
    expect(button).toBeEnabled()
    await user.click(within(list).getByRole('checkbox', { name: 'Konsol Admin' }))
    expect(within(list).getByRole('checkbox', { name: 'Pilih Semua' })).not.toBeChecked()
    await user.click(button)
    await waitFor(() =>
      expect(db.bugReporting.find((b) => b.projectId === '1')!.report_features).toHaveLength(
        names.length - 1,
      ),
    )
    view.unmount()

    renderRoute('/publik/masalah/DEMO-KARIR', { dataSource })
    const part = await screen.findByLabelText(/Bagian yang Bermasalah/)
    const options = within(part)
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(options[0]).toBe('Pilih Fitur/Modul')
    expect(options.at(-1)).toBe('Tidak Tahu / Lainnya')
    expect(options).toContain('Lowongan Kerja')
    expect(options).not.toContain('Konsol Admin')
    expect(options).toHaveLength(names.length + 1)
  })

  it('asks only for the page in free words when no feature is ticked', async () => {
    const { db, dataSource } = setup()
    const reporting = db.bugReporting.find((b) => b.projectId === '1')!
    reporting.accept_reports = true
    reporting.report_features = []
    renderRoute('/publik/masalah/DEMO-KARIR', { dataSource })
    expect(await screen.findByLabelText(/Di halaman mana/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Bagian yang Bermasalah/)).toBeNull()
  })

  it('keeps every source in one list, with a filter and a mark for what the public sent', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = setup()
    db.bugReporting.find((b) => b.projectId === '1')!.accept_reports = true
    const { files } = await dataSource.uploadPublicReportFile('DEMO-KARIR', pngFile())
    await filesChecked()
    await dataSource.sendPublicBugReport('DEMO-KARIR', {
      title: 'Tombol lamar tidak merespons',
      description: 'Setelah menekan Lamar, tidak terjadi apa-apa.',
      consent: true,
      files: files.map(({ file_id, claim }) => ({ file_id, claim })),
    })
    const { router } = renderRoute(`${P}/bugs`, { dataSource })
    const table = await screen.findByRole('table')
    const row = within(table).getByText('Tombol lamar tidak merespons').closest('tr') as HTMLElement
    expect(within(row).getByText('Laporan Publik')).toBeInTheDocument()
    // Problems found in a UAT are in the same list, without a mark.
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(5)
    expect(within(table).getAllByText('Laporan Publik')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: /Saring Lebih Lanjut/ }))
    await user.selectOptions(screen.getByLabelText('Sumber'), 'Laporan Publik')
    await waitFor(() => expect(router.state.location.search).toContain('source=PUBLIC'))
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2),
    )
  })
})
