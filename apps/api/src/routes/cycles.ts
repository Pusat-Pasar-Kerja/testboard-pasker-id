import {
  cycleCreateSchema,
  cycleUpdateSchema,
  phaseDeleteQuerySchema,
  type CycleDto,
  type CycleStatus,
} from '@testboard/shared'
import type { Context } from 'hono'
import { Hono } from 'hono'
import type { Pool, PoolConnection } from 'mysql2/promise'
import type { z } from 'zod'
import { requirePermission } from '../access/project-access.js'
import {
  execute,
  insertedId,
  isDuplicateKey,
  isoDate,
  select,
  selectOne,
  withTransaction,
  type Db,
} from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { idParam, parseBody, parseWith } from '../lib/validation.js'
import { phaseContents, removePhase } from '../removal/phase.js'
import type { AppEnv } from '../types.js'

async function listCycles(db: Db, projectId: string, cycleId?: string): Promise<CycleDto[]> {
  const rows = await select<{
    id: string
    cycle_code: string
    title: string
    description: string | null
    status_code: CycleStatus
    starts_on: Date | string | null
    ends_on: Date | string | null
    run_count: number
    is_public: number
  }>(
    db,
    `SELECT c.*, (SELECT COUNT(*) FROM test_runs r WHERE r.cycle_id = c.id AND r.run_kind = 'UAT') AS run_count
       FROM test_cycles c
      WHERE c.project_id = ? AND (? IS NULL OR c.id = ?)
      ORDER BY c.starts_on DESC, c.id DESC`,
    [projectId, cycleId ?? null, cycleId ?? null],
  )
  return rows.map((row) => ({
    id: String(row.id),
    cycle_code: row.cycle_code,
    title: row.title,
    description: row.description,
    status_code: row.status_code,
    starts_on: isoDate(row.starts_on),
    ends_on: isoDate(row.ends_on),
    run_count: Number(row.run_count),
    is_public: Number(row.is_public) === 1,
  }))
}

export type CycleCreateBody = z.output<typeof cycleCreateSchema>
export type CycleUpdateBody = z.output<typeof cycleUpdateSchema>

const codeTaken = () =>
  new AppError(409, 'CONFLICT', 'Cycle code already exists in this project.', [
    { field: 'cycle_code', message: 'Already used' },
  ])

/** A new Fase; its code is unique in the project (409). Returns its id. */
export async function createCycle(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  input: CycleCreateBody,
): Promise<string> {
  try {
    const result = await execute(
      conn,
      `INSERT INTO test_cycles (project_id, cycle_code, title, description, starts_on, ends_on, status_code)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        projectId,
        input.cycle_code,
        input.title,
        input.description ?? null,
        input.starts_on ?? null,
        input.ends_on ?? null,
        input.status_code,
      ],
    )
    const id = insertedId(result)
    await writeAudit(conn, c, {
      projectId,
      entityType: 'test_cycle',
      entityId: id,
      action: 'CREATE',
      newValues: input,
    })
    return id
  } catch (error) {
    if (isDuplicateKey(error)) throw codeTaken()
    throw error
  }
}

/**
 * Change one Fase: code, title, description, dates and status. The end date may not come
 * before the start date (422). Returns whether anything changed.
 */
export async function updateCycle(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  cycleId: string,
  input: CycleUpdateBody,
): Promise<boolean> {
  const before = await selectOne<{
    cycle_code: string
    title: string
    description: string | null
    starts_on: Date | null
    ends_on: Date | null
    status_code: CycleStatus
  }>(
    conn,
    'SELECT cycle_code, title, description, starts_on, ends_on, status_code FROM test_cycles WHERE id = ? AND project_id = ? FOR UPDATE',
    [cycleId, projectId],
  )
  if (!before) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const startsOn = input.starts_on === undefined ? isoDate(before.starts_on) : input.starts_on
  const endsOn = input.ends_on === undefined ? isoDate(before.ends_on) : input.ends_on
  if (startsOn && endsOn && startsOn > endsOn) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
      { field: 'ends_on', message: 'End date must not be before the start date' },
    ])
  }
  try {
    await execute(
      conn,
      `UPDATE test_cycles SET cycle_code = COALESCE(?, cycle_code),
              title = COALESCE(?, title),
              description = IF(?, ?, description),
              starts_on = ?, ends_on = ?,
              status_code = COALESCE(?, status_code)
        WHERE id = ? AND project_id = ?`,
      [
        input.cycle_code ?? null,
        input.title ?? null,
        input.description !== undefined ? 1 : 0,
        input.description ?? null,
        startsOn,
        endsOn,
        input.status_code ?? null,
        cycleId,
        projectId,
      ],
    )
  } catch (error) {
    if (isDuplicateKey(error)) throw codeTaken()
    throw error
  }
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_cycle',
    entityId: cycleId,
    action: 'UPDATE',
    oldValues: before,
    newValues: input,
  })
  return (
    (input.cycle_code !== undefined && input.cycle_code !== before.cycle_code) ||
    (input.title !== undefined && input.title !== before.title) ||
    (input.description !== undefined && (input.description ?? null) !== before.description) ||
    startsOn !== isoDate(before.starts_on) ||
    endsOn !== isoDate(before.ends_on) ||
    (input.status_code !== undefined && input.status_code !== before.status_code)
  )
}

/** Test cycles (e.g. "UAT Phase 1 - 2026"): a grouping of runs over a period. */
export function cycleRoutes(pool: Pool) {
  const routes = new Hono<AppEnv>()

  routes.get('/', requirePermission('project.read'), async (c) =>
    c.json(await listCycles(pool, c.get('project').id)),
  )

  routes.post('/', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const input = await parseBody(c, cycleCreateSchema)
    const cycleId = await withTransaction(pool, (conn) => createCycle(conn, c, project.id, input))
    const [created] = await listCycles(pool, project.id, cycleId)
    return c.json(created, 201)
  })

  routes.patch('/:cycleId', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const cycleId = idParam(c, 'cycleId')
    const input = await parseBody(c, cycleUpdateSchema)
    await withTransaction(pool, (conn) => updateCycle(conn, c, project.id, cycleId, input))
    const [updated] = await listCycles(pool, project.id, cycleId)
    return c.json(updated)
  })

  /** What the Fase holds, shown before it is deleted. */
  routes.get('/:cycleId/contents', requirePermission('run.write'), async (c) => {
    const { groups: _groups, ...contents } = await phaseContents(
      pool,
      c.get('project').id,
      idParam(c, 'cycleId'),
    )
    c.header('Cache-Control', 'no-store')
    return c.json(contents)
  })

  /** Delete a Fase; what it holds moves to another Fase or "Belum Masuk Fase" (ADR 0028). */
  routes.delete('/:cycleId', requirePermission('run.write'), async (c) => {
    const query = parseWith(phaseDeleteQuerySchema, c.req.query())
    const cycleId = idParam(c, 'cycleId')
    const project = c.get('project')
    const moveTo =
      query.move_to === undefined ? undefined : query.move_to === 'none' ? null : query.move_to
    const { title: _title, ...result } = await withTransaction(pool, (conn) =>
      removePhase(conn, c, project.id, cycleId, moveTo),
    )
    return c.json(result)
  })

  return routes
}
