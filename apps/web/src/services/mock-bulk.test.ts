import { describe, expect, it } from 'vitest'
import { createMockDb } from '../mocks/seed'
import { createMockDataSource } from './mock-data-source'

/** Bulk actions in the demo (ADR 0032): the same outcomes as the API, and a dry run changes nothing. */
const MAIN = 'DEMO-KARIR'

function setup() {
  const db = createMockDb()
  db.currentUserId = '1'
  const source = createMockDataSource({ latencyMs: 0, db, superAdmin: true })
  const main = db.projects.find((p) => p.project_code === MAIN)!
  const fase = db.cycles.find((c) => c.projectId === main.id)!
  return { db, source, main, fase }
}

describe('Tambah Sekaligus in the demo', () => {
  it('gives a UAT without feature codes every Fitur folder of its Fase', async () => {
    const { db, source, main, fase } = setup()
    const folders = new Set(
      db.cases
        .filter(
          (c) => c.projectId === main.id && c.cycleId === fase.id && c.case_status !== 'ARCHIVED',
        )
        .map((c) => c.moduleId),
    )
    expect(folders.size).toBeGreaterThan(1)
    const result = await source.bulkCreate(MAIN, 'uats', {
      rows: [{ name: 'UAT Semua Fitur', cycle_code: fase.cycle_code ?? '' }],
    })
    expect(result.rows.map((row) => row.reason ?? 'CREATED')).toEqual(['CREATED'])
    const uat = db.runs.find((r) => r.projectId === main.id && r.name === 'UAT Semua Fitur')!
    expect(
      new Set(db.uatFeatures.filter((f) => f.runId === uat.id).map((f) => f.moduleId)),
    ).toEqual(folders)
  })
})

describe('Hapus Sekaligus in the demo', () => {
  it('moves the contents of a Fase with UATs to the chosen Fase, and the dry run changes nothing', async () => {
    const { db, source, main, fase } = setup()
    const added = await source.bulkCreate(MAIN, 'phases', {
      rows: [{ cycle_code: 'FASE-2', title: 'Fase 2' }],
    })
    expect(added.created).toBe(1)
    const target = db.cycles.find((c) => c.projectId === main.id && c.cycle_code === 'FASE-2')!
    const before = JSON.stringify(db.cycles)
    const input = { ids: [fase.id], options: { move_to: target.id } }

    const dry = await source.bulkDelete(MAIN, 'phases', { ...input, dry_run: true })
    expect(dry.skipped).toEqual([])
    expect(dry.outcomes).toEqual({ DELETED: 1 })
    expect(dry.effects.moved_uats).toBeGreaterThan(0)
    expect(JSON.stringify(db.cycles)).toBe(before)

    const real = await source.bulkDelete(MAIN, 'phases', input)
    expect(real).toEqual(dry)
    expect(db.cycles.some((c) => c.id === fase.id)).toBe(false)
  })

  it('keeps two dry runs at the same time apart (a page may ask twice)', async () => {
    const { db, source, main, fase } = setup()
    await source.bulkCreate(MAIN, 'phases', { rows: [{ cycle_code: 'FASE-2', title: 'Fase 2' }] })
    const target = db.cycles.find((c) => c.projectId === main.id && c.cycle_code === 'FASE-2')!
    const before = JSON.stringify({ cycles: db.cycles, runs: db.runs, cases: db.cases })
    const input = { ids: [fase.id], dry_run: true, options: { move_to: target.id } }
    const [first, second] = await Promise.all([
      source.bulkDelete(MAIN, 'phases', input),
      source.bulkDelete(MAIN, 'phases', input),
    ])
    expect(first.skipped).toEqual([])
    expect(second).toEqual(first)
    expect(JSON.stringify({ cycles: db.cycles, runs: db.runs, cases: db.cases })).toBe(before)
  })

  it('skips a Fase with UATs when its contents would have no Fase', async () => {
    const { source, fase } = setup()
    const res = await source.bulkDelete(MAIN, 'phases', {
      ids: [fase.id],
      dry_run: true,
      options: { move_to: 'none' },
    })
    expect(res.skipped).toEqual([
      { id: fase.id, code: fase.cycle_code, reason: 'UATS_NEED_A_PHASE' },
    ])
  })

  it('takes the Super Admin out together with another member, as the server does', async () => {
    const { db, source, main } = setup()
    const other = main.members.find((m) => m.userId !== db.currentUserId)!.userId
    const ids = [db.currentUserId, other]
    const preview = await source.bulkDelete(MAIN, 'members', { ids, dry_run: true })
    expect(preview).toMatchObject({ outcomes: { DELETED: 2 }, skipped: [] })
    const done = await source.bulkDelete(MAIN, 'members', { ids })
    expect(done).toMatchObject({ outcomes: { DELETED: 2 }, skipped: [] })
    // The dry run puts copies back, so the project is looked up again.
    const after = db.projects.find((p) => p.project_code === MAIN)!
    expect(after.members.some((m) => ids.includes(m.userId))).toBe(false)
    // A Super Admin manages every project, also one they are no longer a member of.
    await expect(source.getProject(MAIN)).resolves.toMatchObject({ project_code: MAIN })
  })
})
