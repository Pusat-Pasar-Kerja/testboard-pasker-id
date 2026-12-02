import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, select, selectOne, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { applyCaseArchive } from '../routes/test-cases.js'
import type { AppEnv } from '../types.js'
import { filesOf, forgetUnusedFiles } from './files.js'

export type ScenarioRemoval = 'DELETED' | 'ARCHIVED' | 'UNCHANGED'

/** Results recorded on these scenarios, in any UAT or without a UAT, per scenario. */
export async function resultsPerScenario(
  db: Db,
  caseIds: readonly string[],
): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (caseIds.length === 0) return out
  const rows = await select<{ id: string; n: number }>(
    db,
    `SELECT rc.test_case_id AS id, COUNT(e.id) AS n
       FROM test_run_cases rc JOIN test_executions e ON e.run_case_id = rc.id
      WHERE rc.test_case_id IN (${caseIds.map(() => '?').join(', ')})
      GROUP BY rc.test_case_id`,
    [...caseIds],
  )
  for (const row of rows) out.set(String(row.id), Number(row.n))
  return out
}

/**
 * Delete one scenario (ADR 0028). A scenario that was never tested goes completely: out of the
 * UATs that had it waiting, with its steps, versions and reference files. A scenario with
 * results is evidence: with `archiveIfTested` it is archived together with its results (they
 * stay readable in the history); without it the request is refused.
 */
export async function removeScenario(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  caseId: string,
  { archiveIfTested }: { archiveIfTested: boolean },
): Promise<ScenarioRemoval> {
  const row = await selectOne<{
    id: string
    case_code: string
    title: string
    case_status: string
  }>(
    conn,
    'SELECT id, case_code, title, case_status FROM test_cases WHERE id = ? AND project_id = ? FOR UPDATE',
    [caseId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const tested = (await resultsPerScenario(conn, [caseId])).get(String(caseId)) ?? 0
  if (tested > 0) {
    if (!archiveIfTested) {
      throw new AppError(409, 'CONFLICT', 'This scenario has results; archive it instead.', [
        { field: 'results', message: String(tested) },
      ])
    }
    if (row.case_status === 'ARCHIVED') return 'UNCHANGED'
    await applyCaseArchive(conn, c, caseId)
    return 'ARCHIVED'
  }
  const files = await filesOf(conn, 'test_case_files', 'test_case_id', [caseId])
  // Waiting in a UAT without a result yet: it simply leaves that UAT.
  await execute(conn, 'DELETE FROM test_run_cases WHERE test_case_id = ?', [caseId])
  // Scenarios merged into this one keep their own history, without the pointer.
  await execute(conn, 'UPDATE test_cases SET merged_into_id = NULL WHERE merged_into_id = ?', [
    caseId,
  ])
  await execute(conn, 'DELETE FROM test_cases WHERE id = ? AND project_id = ?', [caseId, projectId])
  await forgetUnusedFiles(conn, files)
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_case',
    entityId: String(caseId),
    action: 'DELETE',
    oldValues: { case_code: row.case_code, title: row.title, case_status: row.case_status },
  })
  return 'DELETED'
}
