import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'

/** Delete one scenario group; its scenarios stay, without a group (ADR 0028). */
export async function removeSuite(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  suiteId: string,
): Promise<void> {
  const before = await selectOne<{ name: string }>(
    conn,
    'SELECT name FROM test_suites WHERE id = ? AND project_id = ? FOR UPDATE',
    [suiteId, projectId],
  )
  if (!before) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  await execute(conn, 'DELETE FROM test_suites WHERE id = ? AND project_id = ?', [
    suiteId,
    projectId,
  ])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_suite',
    entityId: suiteId,
    action: 'DELETE',
    oldValues: { name: before.name },
  })
}
