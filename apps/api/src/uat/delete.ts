import type { UatDeleted } from '@testboard/shared'
import { revokeUserSessions } from '../auth/sessions.js'
import { execute, select, selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'
import { routineRunFor } from './routine.js'

/**
 * Deleting a UAT (owner's choice, 2 Dec 2026): the UAT goes, its results stay. Every result
 * moves to the "Tanpa UAT" run of its scenario's Fase (ADR 0021), so the scenario history,
 * evidence and linked problems are kept. Groups that never answered go with their accounts;
 * groups that did keep their account (it names who tested) but their cards stop working.
 */
export async function deleteUatKeepingResults(
  conn: Db,
  projectId: string,
  runId: string,
  userId: string | null,
): Promise<UatDeleted & { name: string; run_code: string; table_ids: string[] }> {
  const uat = await selectOne<{
    id: string
    name: string
    run_code: string
    share_image_file_id: string | null
  }>(
    conn,
    `SELECT id, name, run_code, share_image_file_id FROM test_runs
      WHERE id = ? AND project_id = ? AND run_kind = 'UAT' FOR UPDATE`,
    [runId, projectId],
  )
  if (!uat) throw new AppError(404, 'NOT_FOUND', 'Not found.')

  // Scenarios of this UAT that have results, with the Fase each scenario belongs to now.
  const tried = await select<{
    run_case_id: string
    case_id: string
    cycle_id: string | null
    cycle_code: string | null
    results: number
  }>(
    conn,
    `SELECT rc.id AS run_case_id, rc.test_case_id AS case_id, tc.cycle_id, c.cycle_code,
            COUNT(e.id) AS results
       FROM test_run_cases rc
       JOIN test_cases tc ON tc.id = rc.test_case_id
       LEFT JOIN test_cycles c ON c.id = tc.cycle_id
       JOIN test_executions e ON e.run_case_id = rc.id
      WHERE rc.test_run_id = ?
      GROUP BY rc.id, rc.test_case_id, tc.cycle_id, c.cycle_code
      ORDER BY rc.id`,
    [runId],
  )

  let movedResults = 0
  for (const item of tried) {
    const routineId = await routineRunFor(conn, projectId, item.cycle_id, item.cycle_code, userId)
    const there = await selectOne<{ id: string }>(
      conn,
      'SELECT id FROM test_run_cases WHERE test_run_id = ? AND test_case_id = ? FOR UPDATE',
      [routineId, item.case_id],
    )
    if (!there) {
      // The scenario has no "Tanpa UAT" results yet: its whole history moves as it is.
      const last = await selectOne<{ m: number | null }>(
        conn,
        'SELECT MAX(sort_order) AS m FROM test_run_cases WHERE test_run_id = ?',
        [routineId],
      )
      await execute(
        conn,
        'UPDATE test_run_cases SET test_run_id = ?, assigned_to = NULL, sort_order = ? WHERE id = ?',
        [routineId, Number(last?.m ?? 0) + 1, item.run_case_id],
      )
    } else {
      // It has: the moved attempts are numbered after the ones already there.
      const top = await selectOne<{ m: number | null }>(
        conn,
        'SELECT MAX(attempt_number) AS m FROM test_executions WHERE run_case_id = ?',
        [there.id],
      )
      const attempts = await select<{ id: string }>(
        conn,
        'SELECT id FROM test_executions WHERE run_case_id = ? ORDER BY attempt_number, id',
        [item.run_case_id],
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
    }
    movedResults += Number(item.results)
  }

  const groups = await select<{ id: string; user_id: string }>(
    conn,
    'SELECT id, user_id FROM workshop_tables WHERE run_id = ? AND project_id = ?',
    [runId, projectId],
  )
  for (const group of groups) {
    const used = await selectOne<{ n: number }>(
      conn,
      `SELECT (SELECT COUNT(*) FROM test_executions WHERE tester_id = ?)
            + (SELECT COUNT(*) FROM defects WHERE reported_by = ?)
            + (SELECT COUNT(*) FROM defect_confirmations WHERE user_id = ?) AS n`,
      [group.user_id, group.user_id, group.user_id],
    )
    if (Number(used?.n ?? 0) === 0) {
      // The account goes, and with it the group, its features and its sessions (cascade).
      await execute(conn, "DELETE FROM users WHERE id = ? AND auth_provider = 'WORKSHOP'", [
        group.user_id,
      ])
    } else {
      await execute(
        conn,
        'UPDATE workshop_tables SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3)) WHERE id = ?',
        [group.id],
      )
      await revokeUserSessions(conn, String(group.user_id))
    }
  }

  const tableIds = groups.map((g) => String(g.id))
  await execute(conn, "DELETE FROM short_links WHERE kind = 'UAT' AND target_id = ?", [runId])
  if (tableIds.length > 0) {
    await execute(
      conn,
      `DELETE FROM short_links WHERE kind = 'TABLE' AND target_id IN (${tableIds.map(() => '?').join(', ')})`,
      tableIds,
    )
  }
  if (uat.share_image_file_id) {
    await execute(
      conn,
      'UPDATE file_objects SET deleted_at = COALESCE(deleted_at, UTC_TIMESTAMP(3)) WHERE id = ?',
      [uat.share_image_file_id],
    )
  }
  // What is left goes with the UAT: scenarios without results, features, participants.
  await execute(conn, 'DELETE FROM test_runs WHERE id = ?', [runId])
  return {
    moved_results: movedResults,
    moved_scenarios: tried.length,
    name: uat.name,
    run_code: uat.run_code,
    table_ids: tableIds,
  }
}
