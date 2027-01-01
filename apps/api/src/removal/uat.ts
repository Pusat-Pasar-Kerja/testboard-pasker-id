import type { UatDeleted } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { writeAudit } from '../lib/audit.js'
import type { AppEnv } from '../types.js'
import { deleteUatKeepingResults } from '../uat/delete.js'

/**
 * Delete one UAT (owner's choice, 2 Dec 2026): its results move to "Tanpa UAT" on their
 * scenarios, problems stay, its cards stop working.
 */
export async function removeUat(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  runId: string,
): Promise<UatDeleted & { name: string; run_code: string; table_ids: string[] }> {
  const done = await deleteUatKeepingResults(conn, projectId, runId, c.get('auth')?.userId ?? null)
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_run',
    entityId: runId,
    action: 'DELETE',
    oldValues: { name: done.name, run_code: done.run_code },
    newValues: { moved_results: done.moved_results, moved_scenarios: done.moved_scenarios },
  })
  return done
}
