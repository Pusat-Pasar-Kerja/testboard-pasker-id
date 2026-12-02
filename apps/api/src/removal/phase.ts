import type { PhaseContentsDto, PhaseDeletedDto } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, select, selectOne, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'

const invalid = (message: string) =>
  new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
    { field: 'move_to', message },
  ])

/** What a Fase holds: shown before it is deleted, and what has to move first. */
export async function phaseContents(
  db: Db,
  projectId: string,
  cycleId: string,
): Promise<PhaseContentsDto & { groups: number }> {
  const cycle = await selectOne(db, 'SELECT 1 FROM test_cycles WHERE id = ? AND project_id = ?', [
    cycleId,
    projectId,
  ])
  if (!cycle) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const row = await selectOne<{
    features: number
    scenarios: number
    uats: number
    problems: number
    results: number
    groups: number
  }>(
    db,
    `SELECT
       (SELECT COUNT(*) FROM (
          SELECT module_id FROM test_cases
           WHERE project_id = ? AND cycle_id = ? AND module_id IS NOT NULL AND case_status <> 'ARCHIVED'
          UNION SELECT module_id FROM workshop_features WHERE cycle_id = ?) f) AS features,
       (SELECT COUNT(*) FROM test_cases WHERE project_id = ? AND cycle_id = ?) AS scenarios,
       (SELECT COUNT(*) FROM test_runs WHERE project_id = ? AND cycle_id = ? AND run_kind = 'UAT') AS uats,
       (SELECT COUNT(*) FROM defects WHERE project_id = ? AND cycle_id = ?) AS problems,
       (SELECT COUNT(*) FROM test_executions e
          JOIN test_run_cases rc ON rc.id = e.run_case_id
          JOIN test_runs r ON r.id = rc.test_run_id
         WHERE r.project_id = ? AND r.cycle_id = ? AND r.run_kind = 'ROUTINE') AS results,
       (SELECT COUNT(*) FROM workshop_tables WHERE cycle_id = ?) AS groups`,
    [
      projectId,
      cycleId,
      cycleId,
      projectId,
      cycleId,
      projectId,
      cycleId,
      projectId,
      cycleId,
      projectId,
      cycleId,
      cycleId,
    ],
  )
  return {
    features: Number(row?.features ?? 0),
    scenarios: Number(row?.scenarios ?? 0),
    uats: Number(row?.uats ?? 0),
    problems: Number(row?.problems ?? 0),
    results: Number(row?.results ?? 0),
    groups: Number(row?.groups ?? 0),
  }
}

/**
 * Move one run case of a "Tanpa UAT" run into another run: as it is when the scenario is not
 * there yet, otherwise its attempts are numbered after the ones already there (as when a UAT
 * is deleted, ADR 0026).
 */
async function mergeRunCase(
  conn: PoolConnection,
  runCase: { id: string; test_case_id: string },
  targetRunId: string,
) {
  const there = await selectOne<{ id: string }>(
    conn,
    'SELECT id FROM test_run_cases WHERE test_run_id = ? AND test_case_id = ? FOR UPDATE',
    [targetRunId, runCase.test_case_id],
  )
  if (!there) {
    const last = await selectOne<{ m: number | null }>(
      conn,
      'SELECT MAX(sort_order) AS m FROM test_run_cases WHERE test_run_id = ?',
      [targetRunId],
    )
    await execute(conn, 'UPDATE test_run_cases SET test_run_id = ?, sort_order = ? WHERE id = ?', [
      targetRunId,
      Number(last?.m ?? 0) + 1,
      runCase.id,
    ])
    return
  }
  const top = await selectOne<{ m: number | null }>(
    conn,
    'SELECT MAX(attempt_number) AS m FROM test_executions WHERE run_case_id = ?',
    [there.id],
  )
  const attempts = await select<{ id: string }>(
    conn,
    'SELECT id FROM test_executions WHERE run_case_id = ? ORDER BY attempt_number, id',
    [runCase.id],
  )
  let next = Number(top?.m ?? 0) + 1
  for (const attempt of attempts) {
    await execute(
      conn,
      'UPDATE test_executions SET run_case_id = ?, attempt_number = ? WHERE id = ?',
      [there.id, next, attempt.id],
    )
    next += 1
  }
  await execute(conn, 'DELETE FROM test_run_cases WHERE id = ?', [runCase.id])
}

/**
 * Delete a Fase (ADR 0028). Whatever it holds moves first to `moveTo` (another Fase, or null for
 * "Belum Masuk Fase"): scenarios, feature folders, UATs with their groups, problems, and the
 * results recorded without a UAT. Nothing is lost; an empty Fase simply goes. UATs always
 * belong to a Fase, so a Fase with UATs needs another Fase to receive them.
 */
export async function removePhase(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  cycleId: string,
  moveTo: string | null | undefined,
): Promise<PhaseDeletedDto & { title: string }> {
  const cycle = await selectOne<{ id: string; cycle_code: string; title: string }>(
    conn,
    'SELECT id, cycle_code, title FROM test_cycles WHERE id = ? AND project_id = ? FOR UPDATE',
    [cycleId, projectId],
  )
  if (!cycle) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const { groups, ...contents } = await phaseContents(conn, projectId, cycleId)
  const holds = Object.values(contents).some((n) => n > 0) || groups > 0
  if (holds) {
    if (moveTo === undefined) throw invalid('REQUIRED')
    if (moveTo === null && (contents.uats > 0 || groups > 0)) throw invalid('UATS_NEED_A_PHASE')
    if (moveTo !== null) {
      const target = await selectOne(
        conn,
        'SELECT 1 FROM test_cycles WHERE id = ? AND project_id = ? FOR UPDATE',
        [moveTo, projectId],
      )
      if (!target || String(moveTo) === String(cycleId))
        throw invalid('Cycle not found in this project')
    }
    const to = moveTo ?? null
    await execute(
      conn,
      'UPDATE test_cases SET cycle_id = ? WHERE project_id = ? AND cycle_id = ?',
      [to, projectId, cycleId],
    )
    if (to !== null) {
      await execute(
        conn,
        `INSERT IGNORE INTO workshop_features (cycle_id, module_id, state_code)
         SELECT ?, module_id, state_code FROM workshop_features WHERE cycle_id = ?`,
        [to, cycleId],
      )
      await execute(conn, 'UPDATE workshop_tables SET cycle_id = ? WHERE cycle_id = ?', [
        to,
        cycleId,
      ])
    }
    await execute(
      conn,
      "UPDATE test_runs SET cycle_id = ? WHERE project_id = ? AND cycle_id = ? AND run_kind = 'UAT'",
      [to, projectId, cycleId],
    )
    await execute(conn, 'UPDATE defects SET cycle_id = ? WHERE project_id = ? AND cycle_id = ?', [
      to,
      projectId,
      cycleId,
    ])
    // Results without a UAT: into the receiving Fase's own "Tanpa UAT" run.
    const routines = await select<{ id: string }>(
      conn,
      "SELECT id FROM test_runs WHERE project_id = ? AND cycle_id = ? AND run_kind = 'ROUTINE' ORDER BY id",
      [projectId, cycleId],
    )
    for (const routine of routines) {
      const target = await selectOne<{ id: string }>(
        conn,
        `SELECT id FROM test_runs
          WHERE project_id = ? AND run_kind = 'ROUTINE' AND cycle_id <=> ? AND id <> ?
          ORDER BY id LIMIT 1 FOR UPDATE`,
        [projectId, to, routine.id],
      )
      if (!target) {
        await execute(conn, 'UPDATE test_runs SET cycle_id = ? WHERE id = ?', [to, routine.id])
        continue
      }
      const runCases = await select<{ id: string; test_case_id: string }>(
        conn,
        'SELECT id, test_case_id FROM test_run_cases WHERE test_run_id = ? ORDER BY sort_order, id',
        [routine.id],
      )
      for (const runCase of runCases) await mergeRunCase(conn, runCase, String(target.id))
      await execute(conn, 'DELETE FROM test_runs WHERE id = ?', [routine.id])
    }
  }
  await execute(conn, 'DELETE FROM test_cycles WHERE id = ? AND project_id = ?', [
    cycleId,
    projectId,
  ])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_cycle',
    entityId: String(cycleId),
    action: 'DELETE',
    oldValues: { cycle_code: cycle.cycle_code, title: cycle.title },
    newValues: holds ? { moved_to: moveTo ?? null, ...contents } : undefined,
  })
  return { moved: contents, title: cycle.title }
}
