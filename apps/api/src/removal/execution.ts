import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'
import { filesOf, forgetUnusedFiles } from './files.js'

/** One recorded attempt of the project with its tester and the status of its run. */
export async function loadExecution(db: Db, projectId: string, executionId: string) {
  const row = await selectOne<{ id: string; tester_id: string | null; run_status: string }>(
    db,
    `SELECT e.id, e.tester_id, r.status_code AS run_status
       FROM test_executions e
       JOIN test_run_cases trc ON trc.id = e.run_case_id
       JOIN test_runs r ON r.id = trc.test_run_id
      WHERE e.id = ? AND r.project_id = ?`,
    [executionId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return row
}

/**
 * Delete one recorded result as the single-item route does (ADR 0028): not in a LOCKED run,
 * which is final (409), and then `removeExecution`.
 */
export async function removeExecutionChecked(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  executionId: string,
): Promise<void> {
  const execution = await loadExecution(conn, projectId, executionId)
  if (execution.run_status === 'LOCKED') {
    throw new AppError(409, 'CONFLICT', 'The run is locked and cannot be changed.')
  }
  await removeExecution(conn, c, projectId, executionId)
}

/**
 * Delete one recorded result (ADR 0028), e.g. one saved on the wrong scenario. Only the people
 * who manage the project may; the audit log keeps what it was. Later attempts move up one
 * number so the history stays 1, 2, 3; problems linked to it stay, without the link. A
 * scenario left with no result in its "Tanpa UAT" run leaves that run.
 */
export async function removeExecution(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  executionId: string,
): Promise<void> {
  const row = await selectOne<{
    run_case_id: string
    attempt_number: number
    result_status: string
    run_kind: string
    run_code: string
    case_code: string
  }>(
    conn,
    `SELECT e.run_case_id, e.attempt_number, e.result_status, r.run_kind, r.run_code, tc.case_code
       FROM test_executions e
       JOIN test_run_cases rc ON rc.id = e.run_case_id
       JOIN test_runs r ON r.id = rc.test_run_id
       JOIN test_cases tc ON tc.id = rc.test_case_id
      WHERE e.id = ? AND r.project_id = ?
      FOR UPDATE`,
    [executionId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const files = await filesOf(conn, 'execution_files', 'execution_id', [executionId])
  await execute(conn, 'DELETE FROM defect_execution_links WHERE execution_id = ?', [executionId])
  await execute(conn, 'DELETE FROM test_executions WHERE id = ?', [executionId])
  await execute(
    conn,
    `UPDATE test_executions SET attempt_number = attempt_number - 1
      WHERE run_case_id = ? AND attempt_number > ? ORDER BY attempt_number`,
    [row.run_case_id, row.attempt_number],
  )
  // The first attempt is always the first try.
  await execute(
    conn,
    "UPDATE test_executions SET execution_kind = 'INITIAL' WHERE run_case_id = ? AND attempt_number = 1",
    [row.run_case_id],
  )
  if (row.run_kind === 'ROUTINE') {
    const left = await selectOne(
      conn,
      'SELECT 1 FROM test_executions WHERE run_case_id = ? LIMIT 1',
      [row.run_case_id],
    )
    if (!left) await execute(conn, 'DELETE FROM test_run_cases WHERE id = ?', [row.run_case_id])
  }
  await forgetUnusedFiles(conn, files)
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_execution',
    entityId: String(executionId),
    action: 'DELETE',
    oldValues: {
      case_code: row.case_code,
      run_code: row.run_code,
      attempt_number: Number(row.attempt_number),
      result_status: row.result_status,
    },
  })
}
