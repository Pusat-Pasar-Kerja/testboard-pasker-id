import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { assertEditable, lockRun } from '../routes/runs-write.js'
import type { AppEnv } from '../types.js'

/**
 * Take one scenario out of a run (a UAT included) while it has no result yet: a scenario with
 * results stays, and a completed or locked run cannot change.
 */
export async function removeRunCase(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  runId: string,
  runCaseId: string,
): Promise<void> {
  const run = await lockRun(conn, projectId, runId)
  assertEditable(run.status_code)
  const row = await selectOne<{ test_case_id: string; attempts: number }>(
    conn,
    `SELECT trc.test_case_id, (SELECT COUNT(*) FROM test_executions e WHERE e.run_case_id = trc.id) AS attempts
       FROM test_run_cases trc WHERE trc.id = ? AND trc.test_run_id = ? FOR UPDATE`,
    [runCaseId, runId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (Number(row.attempts) > 0) {
    throw new AppError(
      409,
      'CONFLICT',
      'This case already has test results and cannot be removed from the run.',
    )
  }
  await execute(conn, 'DELETE FROM test_run_cases WHERE id = ?', [runCaseId])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_run',
    entityId: runId,
    action: 'UPDATE',
    oldValues: { removed_test_case_id: String(row.test_case_id) },
  })
}
