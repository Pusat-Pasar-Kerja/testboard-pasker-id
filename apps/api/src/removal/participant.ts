import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'
import { loadUat } from '../uat/service.js'

/**
 * Take one participant out of a UAT (Peserta UAT). The UAT must belong to the project and the
 * participant to that UAT; anything else is "not found".
 */
export async function removeParticipant(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  uatId: string,
  participantId: string,
): Promise<void> {
  const uat = await loadUat(conn, projectId, uatId)
  const row = await selectOne<{ display_name: string }>(
    conn,
    'SELECT display_name FROM workshop_table_members WHERE id = ? AND run_id = ?',
    [participantId, uat.id],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  await execute(conn, 'DELETE FROM workshop_table_members WHERE id = ?', [participantId])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'test_run',
    entityId: String(uat.id),
    action: 'UPDATE',
    oldValues: { member: row.display_name },
  })
}
