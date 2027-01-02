import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { readOutbox, writeOutbox } from '../lib/outbox'
import { createMockDb } from '../mocks/seed'
import { ApiClientError } from '../services/api-client'
import type { DataSource } from '../services/data-source'
import { createMockDataSource } from '../services/mock-data-source'
import { pickPhoto, writeMyName } from '../test/files'
import { renderRoute } from '../test/render'

/**
 * Testing with a table card (ADR 0033): nobody signs in, everybody says who they are. A name
 * that is not on the list yet is written on the spot, and no answer is lost for want of one.
 */
async function setup(card = '246810') {
  const db = createMockDb()
  const dataSource = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  await dataSource.joinWorkshop(card)
  const table = db.tables.find((t) => t.code === card)!
  const names = () => db.participants.filter((p) => p.tableId === table.id).map((p) => p.name)
  return { db, dataSource, table, names }
}

/** Opens the first feature of the table, where the scenarios are answered. */
async function openScenarios(dataSource: DataSource) {
  const session = await dataSource.getWorkshopSession()
  return renderRoute(`/meja/kerja/fitur/${session.features[0]!.module.id}`, { dataSource })
}

afterEach(() => window.localStorage.clear())

describe('a name instead of an account', () => {
  it('adds a name that is not on the list, asks for the e-mail once and answers under it', async () => {
    const user = userEvent.setup()
    const { db, dataSource, names } = await setup()
    renderRoute('/meja/kerja', { dataSource })
    expect(await screen.findByText(/^Tidak perlu akun atau kata sandi/)).toBeInTheDocument()
    await writeMyName(user, 'Pak Wayan')

    expect(screen.getByRole('radio', { name: 'Pak Wayan' })).toHaveAttribute('aria-checked', 'true')
    expect(names()).toEqual(['Bu Sri', 'Pak Budi', 'Bu Ani', 'Pak Wayan'])
    const person = db.participants.find((p) => p.name === 'Pak Wayan')!
    // A contact, never an account.
    expect(person).toMatchObject({ userId: null, contactEmail: 'peserta@contoh.invalid' })

    await user.click(
      screen.getAllByRole('link', { name: /Mulai menguji|Lanjutkan|Lihat lagi/i })[0]!,
    )
    expect(await screen.findByText('Mengisi sebagai Pak Wayan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sesuai' }))
    expect(await screen.findByText('Tersimpan. Terima kasih!')).toBeInTheDocument()
    expect(db.executions.at(-1)).toMatchObject({
      reporterName: 'Pak Wayan',
      reporterEmail: 'peserta@contoh.invalid',
    })
  })

  it('shows the name field at once when the table has no names, and never makes a twin', async () => {
    const user = userEvent.setup()
    const { db, dataSource, table, names } = await setup()
    for (const p of db.participants) if (p.tableId === table.id) p.tableId = null
    renderRoute('/meja/kerja', { dataSource })
    const field = await screen.findByLabelText('Tulis Nama Anda')
    expect(screen.queryByRole('button', { name: 'Nama Saya Belum Ada' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Pakai Nama Ini' }))
    expect(screen.getByText('Tulis nama Anda dulu.')).toBeInTheDocument()
    expect(field).toBeInTheDocument()
    await writeMyName(user, 'Bu Ratna')
    expect(names()).toEqual(['Bu Ratna'])

    // The same name in other capitals is the same person.
    await user.click(screen.getByRole('radio', { name: 'Bu Ratna' }))
    await user.click(screen.getByRole('button', { name: 'Nama Saya Belum Ada' }))
    await user.type(screen.getByLabelText('Tulis Nama Anda'), 'bu ratna{enter}')
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Bu Ratna' })).toHaveAttribute(
        'aria-checked',
        'true',
      ),
    )
    expect(names()).toEqual(['Bu Ratna'])
  })

  it('keeps working without a connection: the name is used and the answer waits', async () => {
    const user = userEvent.setup()
    const { dataSource, table } = await setup()
    const offline = () =>
      Promise.reject(new ApiClientError(0, 'INTERNAL_ERROR', 'offline', 'test', []))
    const source: DataSource = {
      ...dataSource,
      addWorkshopMember: offline,
      saveWorkshopResult: offline,
    }
    await openScenarios(source)
    await user.click(await screen.findByRole('button', { name: 'Nama Saya Belum Ada' }))
    await user.type(screen.getByLabelText('Tulis Nama Anda'), 'Pak Wayan{enter}')
    expect(await screen.findByText('Mengisi sebagai Pak Wayan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sesuai' }))
    await waitFor(() => expect(readOutbox(table.id)).toHaveLength(1))
    expect(readOutbox(table.id)[0]?.input.tester_name).toBe('Pak Wayan')
  })
})

describe('answers waiting on this device', () => {
  it('wait for a name instead of being refused, and go out once it is chosen', async () => {
    const user = userEvent.setup()
    const { db, dataSource, table } = await setup()
    const session = await dataSource.getWorkshopSession()
    const scenario = (await dataSource.listWorkshopCases(session.features[0]!.module.id))[0]!
    // Queued by an older version, when a name could still be skipped.
    writeOutbox(table.id, [
      {
        client_id: 'lama-1',
        run_case_id: scenario.run_case_id,
        module_id: session.features[0]!.module.id,
        title: scenario.title,
        input: { result_status: 'PASSED', note: null, client_id: 'lama-1' },
        queued_at: '2026-12-30T03:00:00.000Z',
      },
    ])
    const before = db.executions.length
    renderRoute('/meja/kerja', { dataSource })
    expect(await screen.findByText(/^1 jawaban menunggu nama pengisinya/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pilih Nama Saya' })).toHaveAttribute(
      'href',
      '/meja/kerja',
    )
    expect(db.executions).toHaveLength(before)

    await writeMyName(user, 'Pak Wayan')
    await waitFor(() => expect(db.executions).toHaveLength(before + 1))
    expect(db.executions.at(-1)).toMatchObject({ reporterName: 'Pak Wayan' })
    await waitFor(() => expect(readOutbox(table.id)).toEqual([]))
    expect(screen.queryByText(/menunggu nama pengisinya/)).toBeNull()
  })
})

describe('"Tidak Bisa Dicoba" at a table', () => {
  it('asks why first; an error on the page needs a photo and goes into Bug Reporting', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = await setup()
    await openScenarios(dataSource)
    await screen.findByText('Setelah mencoba, apakah hasilnya sesuai?')
    await writeMyName(user, 'Pak Wayan')
    const before = db.defects.length

    await user.click(screen.getByRole('button', { name: 'Tidak Bisa Dicoba' }))
    await user.click(screen.getByRole('button', { name: 'Kirim' }))
    expect(await screen.findByText('Pilih alasannya dulu.')).toBeInTheDocument()
    const why = screen.getByRole('radiogroup', { name: /Kenapa tidak bisa dicoba/ })
    await user.click(
      within(why).getByRole('radio', { name: 'Halaman error atau tidak bisa dibuka' }),
    )
    expect(screen.getByText(/^Halaman yang error juga dicatat sebagai masalah/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Kirim' }))
    expect(
      await screen.findByText('Lampirkan minimal satu foto atau berkas sebagai bukti.'),
    ).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Keterangan Tambahan/), 'muncul tulisan 500')
    await pickPhoto(user)
    await user.click(screen.getByRole('button', { name: 'Kirim' }))
    expect(await screen.findByText(/Masalah dicatat dengan kode BUG-/)).toBeInTheDocument()
    expect(db.defects).toHaveLength(before + 1)
    expect(db.executions.at(-1)).toMatchObject({
      result_status: 'BLOCKED',
      notes: 'Halaman error atau tidak bisa dibuka - muncul tulisan 500',
    })
    expect(db.defects.at(-1)).toMatchObject({
      legacyReporterName: 'Pak Wayan',
      executionIds: [db.executions.at(-1)!.id],
    })
  })

  it('leaves the other reasons in the UAT result only', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = await setup()
    await openScenarios(dataSource)
    await screen.findByText('Setelah mencoba, apakah hasilnya sesuai?')
    await writeMyName(user, 'Pak Wayan')
    const before = db.defects.length
    await user.click(screen.getByRole('button', { name: 'Tidak Bisa Dicoba' }))
    await user.click(screen.getByRole('radio', { name: 'Langkahnya kurang jelas' }))
    expect(screen.queryByText(/^Halaman yang error juga dicatat/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Kirim' }))
    expect(await screen.findByText('Tersimpan. Terima kasih!')).toBeInTheDocument()
    expect(db.executions.at(-1)).toMatchObject({
      result_status: 'BLOCKED',
      notes: 'Langkahnya kurang jelas',
    })
    expect(db.defects).toHaveLength(before)
  })

  it('offers the problem this table already reported, so a second try makes no twin', async () => {
    const user = userEvent.setup()
    const { db, dataSource } = await setup()
    await openScenarios(dataSource)
    await screen.findByText('Setelah mencoba, apakah hasilnya sesuai?')
    await writeMyName(user, 'Pak Wayan')
    const position = /Skenario (\d+) dari/.exec(document.body.textContent ?? '')![1]
    const fail = async (what: string) => {
      await user.click(screen.getByRole('button', { name: 'Tidak Sesuai' }))
      await user.type(screen.getByLabelText(/Apa yang terjadi/), what)
      await pickPhoto(user)
    }
    await fail('Tombol simpan tidak merespon')
    await user.click(screen.getByRole('button', { name: 'Kirim Laporan' }))
    await screen.findByText(/Masalah dicatat dengan kode BUG-/)
    const after = db.defects.length

    // Back to the same scenario, tried again and still not as expected.
    await user.click(screen.getByRole('button', { name: /Lanjut ke Skenario Berikutnya/ }))
    await user.click(await screen.findByRole('button', { name: /Lihat Semua Skenario/ }))
    await user.click(screen.getByRole('button', { name: new RegExp(`^Skenario ${position}:`) }))
    await user.click(await screen.findByRole('button', { name: /Ubah Jawaban/ }))
    await fail('Masih tidak merespon')
    expect(await screen.findByText('Meja Ini Sudah Melaporkannya')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Kirim: Sama seperti Masalah yang Dipilih' }),
    )
    await waitFor(() => expect(db.defects.at(-1)!.executionIds).toHaveLength(2))
    expect(db.defects).toHaveLength(after)
  })
})
