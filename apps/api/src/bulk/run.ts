import type {
  BulkCreateResult,
  BulkDeleteResult,
  BulkEffect,
  BulkOutcome,
  BulkResult,
  BulkRow,
  BulkSkipped,
} from '@testboard/shared'
import type { Pool, PoolConnection } from 'mysql2/promise'
import { AppError } from '../lib/errors.js'

/** What one handled item did, and what else moved or went with it. */
export interface BulkItemDone {
  outcome: BulkOutcome
  effects?: Partial<Record<BulkEffect, number>>
}

interface RunOptions<T> {
  pool: Pool
  ids: readonly string[]
  /** Item label (code or name) per id found in scope; an id without one is NOT_FOUND. */
  labels: Map<string, string>
  /** One item, inside the request's transaction; throw AppError to skip it. */
  work: (conn: PoolConnection, id: string) => Promise<T>
  /** Checks shared by every item (a target Fase, a confirmation); a failure fails the request. */
  prepare?: (conn: PoolConnection) => Promise<void>
  /** Only report: everything is rolled back at the end. */
  dryRun?: boolean
  /** The reason shown for a refused item (bulkReasonOf). */
  reason: (error: AppError) => string
}

/**
 * Runs `work` for every id in one transaction, each item inside its own SAVEPOINT: an item the
 * rules refuse is rolled back on its own and reported, the others stay. A dry run rolls the
 * whole transaction back, so its numbers are exactly what the real run would do (ADR 0032).
 */
async function runItems<T>(
  options: RunOptions<T>,
  tally: (id: string, done: T) => void,
): Promise<BulkSkipped[]> {
  const { pool, ids, labels, work, prepare, dryRun, reason } = options
  const skipped: BulkSkipped[] = []
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await prepare?.(conn)
    for (const id of new Set(ids)) {
      const label = labels.get(id)
      if (label === undefined) {
        skipped.push({ id, code: '', reason: 'NOT_FOUND' })
        continue
      }
      await conn.query('SAVEPOINT bulk_item')
      try {
        const done = await work(conn, id)
        await conn.query('RELEASE SAVEPOINT bulk_item')
        tally(id, done)
      } catch (error) {
        await conn.query('ROLLBACK TO SAVEPOINT bulk_item')
        if (!(error instanceof AppError)) throw error
        skipped.push({ id, code: label, reason: reason(error) })
      }
    }
    if (dryRun) await conn.rollback()
    else await conn.commit()
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
  return skipped
}

export async function runBulkDelete(options: RunOptions<BulkItemDone>): Promise<BulkDeleteResult> {
  const outcomes: BulkDeleteResult['outcomes'] = {}
  const effects: BulkDeleteResult['effects'] = {}
  const skipped = await runItems(options, (_id, done) => {
    outcomes[done.outcome] = (outcomes[done.outcome] ?? 0) + 1
    for (const [key, value] of Object.entries(done.effects ?? {}) as [BulkEffect, number][]) {
      if (value) effects[key] = (effects[key] ?? 0) + value
    }
  })
  return { outcomes, effects, skipped }
}

/** Bulk edit: `work` returns whether the item changed (false = it already had the value). */
export async function runBulkUpdate(options: RunOptions<boolean>): Promise<BulkResult> {
  const result: BulkResult = { updated: 0, unchanged: 0, skipped: [] }
  result.skipped = await runItems(options, (_id, changed) => {
    if (changed) result.updated += 1
    else result.unchanged += 1
  })
  return result
}

/** A row the handler refuses on its own (a Fase code that is not found), with its column. */
export interface RowSkip {
  reason: string
  field: string
}

/**
 * Add Many (ADR 0032): every row through the single create, each inside its own SAVEPOINT, in
 * one transaction. Rows the shared reading already refused are reported without a query.
 */
export async function runBulkCreate(options: {
  pool: Pool
  rows: readonly BulkRow[]
  dryRun?: boolean
  work: (conn: PoolConnection, row: BulkRow) => Promise<RowSkip | undefined>
  reason: (error: AppError) => string
}): Promise<BulkCreateResult> {
  const { pool, rows, dryRun, work, reason } = options
  const result: BulkCreateResult = { created: 0, rows: [] }
  const skip = (row: BulkRow, why: RowSkip) =>
    result.rows.push({ row: row.row, outcome: 'SKIPPED', label: row.label, ...why })
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    for (const row of rows) {
      if (row.problem) {
        skip(row, row.problem)
        continue
      }
      await conn.query('SAVEPOINT bulk_item')
      try {
        const refused = await work(conn, row)
        if (refused) {
          await conn.query('ROLLBACK TO SAVEPOINT bulk_item')
          skip(row, refused)
        } else {
          await conn.query('RELEASE SAVEPOINT bulk_item')
          result.created += 1
          result.rows.push({ row: row.row, outcome: 'CREATED', label: row.label })
        }
      } catch (error) {
        await conn.query('ROLLBACK TO SAVEPOINT bulk_item')
        if (!(error instanceof AppError)) throw error
        skip(row, { reason: reason(error), field: error.details[0]?.field ?? '' })
      }
    }
    if (dryRun) await conn.rollback()
    else await conn.commit()
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
  return result
}
