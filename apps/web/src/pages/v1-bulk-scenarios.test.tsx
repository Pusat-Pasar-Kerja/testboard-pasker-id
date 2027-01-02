import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DOT } from '../lib/format'
import { createMockDb, type MockDb } from '../mocks/seed'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/**
 * Bulk actions on Skenario Uji, Skenario di UAT and Percobaan (ADR 0032, owner's request of
 * 1 Jan 2027): every ticked item goes through its own delete rules, the dialog checks first
 * and names what happens, and refused items are skipped with their reason.
 */
const P = '/projects/DEMO-KARIR'

function setup() {
  const db = createMockDb()
  return { db, dataSource: createMockDataSource({ latencyMs: 0, db }) }
}

/**
 * Items are looked up again after every dialog: the demo's check puts back copies of what it
 * rehearsed on, so a reference from before it no longer reads the live data.
 */
const caseOf = (db: MockDb, caseCode: string) => {
  const found = db.cases.find((c) => c.case_code === caseCode)
  if (!found) throw new Error(caseCode)
  return found
}

const runOf = (db: MockDb, runCode: string) => {
  const found = db.runs.find((r) => r.run_code === runCode)
  if (!found) throw new Error(runCode)
  return found
}

const resultsOf = (db: MockDb, caseId: string) =>
  db.executions.filter((e) =>
    db.runCases.some((rc) => rc.id === e.runCaseId && rc.caseId === caseId),
  )

/** The table and the phone cards both render in jsdom; take the first checkbox. */
const tick = async (user: ReturnType<typeof userEvent.setup>, label: string) =>
  user.click((await screen.findAllByRole('checkbox', { name: label }))[0]!)

describe('Skenario Uji in bulk', () => {
  it('deletes the untested scenario and archives the tested one, named first', async () => {
    const { db, dataSource } = setup()
    const untested = caseOf(db, 'UAT-ADM-005')
    const tested = caseOf(db, 'UAT-ADM-001')
    expect(resultsOf(db, untested.id)).toHaveLength(0)
    expect(resultsOf(db, tested.id).length).toBeGreaterThan(0)
    const user = userEvent.setup()
    renderRoute(`${P}/test-cases`, { dataSource })
    await tick(user, `Pilih ${untested.case_code}`)
    await tick(user, `Pilih ${tested.case_code}`)
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Skenario?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(
      within(dialog).getByText('1 sudah diuji, jadi diarsipkan bersama buktinya, tidak dihapus.'),
    ).toBeInTheDocument()
    // The check changes nothing.
    expect(db.cases.some((c) => c.id === untested.id)).toBe(true)
    expect(caseOf(db, 'UAT-ADM-001').case_status).toBe('READY')

    await user.click(within(dialog).getByRole('button', { name: 'Hapus 2' }))
    expect(await screen.findByText('1 dihapus · 1 diarsipkan')).toBeInTheDocument()
    expect(db.cases.some((c) => c.id === untested.id)).toBe(false)
    expect(caseOf(db, 'UAT-ADM-001').case_status).toBe('ARCHIVED')
    // The evidence stays with the archived scenario.
    expect(resultsOf(db, tested.id).length).toBeGreaterThan(0)
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('selects every scenario the filter shows, across its pages', async () => {
    const { dataSource } = setup()
    const user = userEvent.setup()
    renderRoute(`${P}/test-cases`, { dataSource })
    // 28 scenarios that are not archived; the server shows 25 per page.
    // The table header and the phone cards each have one; a laptop shows the table's.
    await user.click(
      (await screen.findAllByRole('checkbox', { name: 'Pilih Semua di Halaman Ini' }))[0]!,
    )
    const bar = screen.getByRole('region', { name: '25 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Pilih Semua 28 Hasil Saringan' }))
    const all = await screen.findByRole('region', { name: '28 dipilih' })
    expect(within(all).getByText('Semua 28 hasil saringan terpilih.')).toBeInTheDocument()
  })

  it('shows one outcome at a time: a new action takes the older report away', async () => {
    const { db, dataSource } = setup()
    expect(caseOf(db, 'UAT-ADM-005').case_status).toBe('DRAFT')
    const user = userEvent.setup()
    renderRoute(`${P}/test-cases`, { dataSource })

    await tick(user, 'Pilih UAT-ADM-005')
    let bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 1' }))
    expect(await screen.findByText('1 diubah')).toBeInTheDocument()
    expect(caseOf(db, 'UAT-ADM-005').case_status).toBe('READY')

    // Opening Hapus Sekaligus takes the edit report away; the delete report replaces it.
    await tick(user, 'Pilih UAT-ADM-005')
    bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Skenario?' })
    expect(screen.queryByText(/diubah · /)).not.toBeInTheDocument()
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    expect(db.cases.some((c) => c.case_code === 'UAT-ADM-005')).toBe(false)

    // A finished edit takes the delete report away in turn.
    await tick(user, 'Pilih UAT-ADM-001')
    bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.selectOptions(within(bar).getByLabelText('Aksi'), 'Jadikan Draf')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan ke 1' }))
    expect(await screen.findByText('1 diubah')).toBeInTheDocument()
    expect(screen.queryByText(/dihapus · /)).not.toBeInTheDocument()
    expect(caseOf(db, 'UAT-ADM-001').case_status).toBe('DRAFT')
  })
})

describe('Skenario di UAT in bulk', () => {
  it('takes the untested scenario out of the UAT and skips the one with results', async () => {
    const { db, dataSource } = setup()
    const run = runOf(db, 'RUN-S2-20261109')
    const rowOf = (caseCode: string) =>
      db.runCases.find((rc) => rc.runId === run.id && rc.caseId === caseOf(db, caseCode).id)!
    const untested = rowOf('UAT-AUTH-001')
    const tested = rowOf('UAT-AUTH-002')
    expect(db.executions.some((e) => e.runCaseId === untested.id)).toBe(false)
    expect(db.executions.some((e) => e.runCaseId === tested.id)).toBe(true)
    const user = userEvent.setup()
    renderRoute(`${P}/runs/${run.id}`, { dataSource })
    await tick(user, 'Pilih UAT-AUTH-001')
    await tick(user, 'Pilih UAT-AUTH-002')
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    // Assigning stays in the same bar.
    expect(within(bar).getByRole('button', { name: 'Terapkan' })).toBeInTheDocument()
    // Taken out of the UAT, as with the single Keluarkan; the scenario itself stays.
    await user.click(within(bar).getByRole('button', { name: 'Keluarkan Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Keluarkan 2 Skenario dari UAT Ini?',
    })
    expect(await within(dialog).findByText('1 akan dikeluarkan.')).toBeInTheDocument()
    expect(within(dialog).getByText(/bisa dimasukkan nanti/)).toBeInTheDocument()
    expect(within(dialog).getByText('1 dilewati:')).toBeInTheDocument()
    expect(within(dialog).getByText(/sudah punya hasil uji/)).toBeInTheDocument()
    expect(within(dialog).queryByText(/tidak bisa dikembalikan/)).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Keluarkan 1' }))
    expect(await screen.findByText('1 dikeluarkan · 1 dilewati')).toBeInTheDocument()
    expect(db.runCases.some((rc) => rc.id === untested.id)).toBe(false)
    expect(db.runCases.some((rc) => rc.id === tested.id)).toBe(true)
    // The scenario itself stays in the library.
    expect(db.cases.some((c) => c.case_code === 'UAT-AUTH-001')).toBe(true)
  })

  it('assigns the ticked scenarios from the same bar', async () => {
    const { db, dataSource } = setup()
    const run = runOf(db, 'RUN-S2-20261109')
    const row = db.runCases.find(
      (rc) => rc.runId === run.id && rc.caseId === caseOf(db, 'UAT-AUTH-001').id,
    )!
    expect(row.assignedTo).toBe('3')
    const user = userEvent.setup()
    renderRoute(`${P}/runs/${run.id}`, { dataSource })
    await tick(user, 'Pilih UAT-AUTH-001')
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.selectOptions(within(bar).getByLabelText('Tugaskan ke'), 'Demo Penguji 2')
    await user.click(within(bar).getByRole('button', { name: 'Terapkan' }))
    expect(
      await screen.findByText('1 skenario uji ditugaskan ke Demo Penguji 2.'),
    ).toBeInTheDocument()
    expect(db.runCases.find((rc) => rc.id === row.id)?.assignedTo).toBe('4')
    expect(screen.queryByRole('region', { name: /dipilih/ })).not.toBeInTheDocument()
  })

  it('offers no Keluarkan Sekaligus once the UAT is completed', async () => {
    const { db, dataSource } = setup()
    const run = runOf(db, 'RUN-S1-20261012')
    expect(run.status_code).toBe('COMPLETED')
    const user = userEvent.setup()
    renderRoute(`${P}/runs/${run.id}`, { dataSource })
    await tick(user, 'Pilih UAT-AUTH-001')
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    expect(within(bar).getByRole('button', { name: 'Terapkan' })).toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: 'Keluarkan Sekaligus' })).toBeNull()
  })
})

/** The checkbox of the first attempt in one UAT. */
const attemptName = (uat: string) => `Pilih Percobaan 1${DOT}${uat}`

describe('Percobaan in bulk', () => {
  it('deletes the ticked attempts and skips the one in a locked UAT', async () => {
    const { db, dataSource } = setup()
    const sprint1 = runOf(db, 'RUN-S1-20261012')
    await dataSource.changeRunStatus('DEMO-KARIR', sprint1.id, 'LOCKED')
    const scenario = caseOf(db, 'UAT-AUTH-004')
    const attemptIn = (runCode: string, n: number) =>
      db.executions.find(
        (e) =>
          e.attempt_number === n &&
          db.runCases.some(
            (rc) =>
              rc.id === e.runCaseId &&
              rc.caseId === scenario.id &&
              rc.runId === runOf(db, runCode).id,
          ),
      )!
    const locked = attemptIn('RUN-S1-20261012', 1)
    const open = attemptIn('RUN-S2-20261109', 1)
    const user = userEvent.setup()
    renderRoute(`${P}/test-cases/${scenario.id}?tab=results`, { dataSource })
    expect(await screen.findByRole('checkbox', { name: 'Pilih Semua' })).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: attemptName('UAT Sprint 1') }))
    await user.click(screen.getByRole('checkbox', { name: attemptName('UAT Sprint 2') }))
    const bar = screen.getByRole('region', { name: '2 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 2 Percobaan?' })
    expect(await within(dialog).findByText('1 akan dihapus.')).toBeInTheDocument()
    expect(within(dialog).getByText(/UAT-nya sudah dikunci/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus · 1 dilewati')).toBeInTheDocument()
    expect(db.executions.some((e) => e.id === open.id)).toBe(false)
    expect(db.executions.some((e) => e.id === locked.id)).toBe(true)
    // The list follows: the deleted attempt is gone, the locked one stays.
    expect(
      await screen.findByRole('checkbox', { name: attemptName('UAT Sprint 1') }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: attemptName('UAT Sprint 2') })).toBeNull()
  })

  it('keeps the outcome in view when the last attempt is deleted', async () => {
    const { db, dataSource } = setup()
    const scenario = caseOf(db, 'UAT-AUTH-001')
    expect(resultsOf(db, scenario.id)).toHaveLength(1)
    const user = userEvent.setup()
    renderRoute(`${P}/test-cases/${scenario.id}?tab=results`, { dataSource })
    await user.click(await screen.findByRole('checkbox', { name: 'Pilih Semua' }))
    const bar = screen.getByRole('region', { name: '1 dipilih' })
    await user.click(within(bar).getByRole('button', { name: 'Hapus Sekaligus' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Hapus 1 Percobaan?' })
    await user.click(await within(dialog).findByRole('button', { name: 'Hapus 1' }))
    expect(await screen.findByText('1 dihapus')).toBeInTheDocument()
    expect(
      await screen.findByText('Belum ada yang mengisi hasil skenario ini.'),
    ).toBeInTheDocument()
    expect(resultsOf(db, scenario.id)).toHaveLength(0)
  })
})
