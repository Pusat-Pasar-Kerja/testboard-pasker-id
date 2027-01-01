import type { MemberRole } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'

/** Take one person out of a project (ADR 0017); their account stays. */
export async function removeMember(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  userId: string,
): Promise<void> {
  const current = await selectOne<{ role_code: MemberRole }>(
    conn,
    'SELECT role_code FROM project_members WHERE project_id = ? AND user_id = ? FOR UPDATE',
    [projectId, userId],
  )
  if (!current) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  await execute(conn, 'DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [
    projectId,
    userId,
  ])
  await writeAudit(conn, c, {
    projectId,
    entityType: 'project_member',
    entityId: userId,
    action: 'DELETE',
    oldValues: current,
  })
}
