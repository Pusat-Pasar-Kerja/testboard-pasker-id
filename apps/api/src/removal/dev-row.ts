import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute } from '../db/tx.js'
import { auditOf, featureCode, lockedRow } from '../development/write.js'
import { writeAudit } from '../lib/audit.js'
import type { AppEnv } from '../types.js'

/** Delete one progress row of Pengembangan; its Fitur, scenarios and results stay as they are. */
export async function removeDevRow(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  rowId: string,
): Promise<void> {
  const before = await lockedRow(conn, projectId, rowId)
  await execute(conn, 'DELETE FROM dev_items WHERE id = ? AND project_id = ?', [rowId, projectId])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'dev_item',
    entityId: rowId,
    action: 'DELETE',
    oldValues: auditOf(before, await featureCode(conn, before.module_id)),
  })
}
