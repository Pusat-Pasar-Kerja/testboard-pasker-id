import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'
import { loadUat } from '../uat/service.js'
import type { TableRow } from '../workshop/service.js'

/**
 * Delete one group of a UAT with its table card, as long as it never answered anything; a
 * group with answers, problems or "+1" can only be blocked (409, HAS_ACTIVITY).
 */
export async function removeTable(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  uatId: string,
  tableId: string,
): Promise<void> {
  const uat = await loadUat(conn, projectId, uatId)
  const row = await selectOne<TableRow>(
    conn,
    'SELECT * FROM workshop_tables WHERE id = ? AND run_id = ? FOR UPDATE',
    [tableId, uat.id],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const used = await selectOne<{ n: number }>(
    conn,
    `SELECT (SELECT COUNT(*) FROM test_executions WHERE tester_id = ?)
          + (SELECT COUNT(*) FROM defects WHERE reported_by = ?)
          + (SELECT COUNT(*) FROM defect_confirmations WHERE user_id = ?) AS n`,
    [row.user_id, row.user_id, row.user_id],
  )
  if (Number(used?.n ?? 0) > 0) {
    throw new AppError(409, 'CONFLICT', 'This table already has answers; block it instead.', [
      { field: 'table', message: 'HAS_ACTIVITY' },
    ])
  }
  await writeAudit(conn, c, {
    projectId,
    entityType: 'workshop_table',
    entityId: tableId,
    action: 'DELETE',
    oldValues: { name: row.name },
  })
  // Its people stay in the UAT without a group (ON DELETE SET NULL); removing the account
  // removes the group, its features and its sessions (cascade).
  await execute(conn, 'DELETE FROM users WHERE id = ? AND auth_provider = ?', [
    row.user_id,
    'WORKSHOP',
  ])
}
