import { roleCan } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv, ProjectAccess } from '../types.js'

/**
 * Delete one comment of a problem (ADR 0028): the person who wrote it may, and so may every
 * role that can delete problems. The problem is locked first, as for any change to it.
 */
export async function removeComment(
  conn: PoolConnection,
  c: Context<AppEnv>,
  project: Pick<ProjectAccess, 'id' | 'role'>,
  defectId: string,
  commentId: string,
): Promise<void> {
  const defect = await selectOne(
    conn,
    'SELECT id FROM defects WHERE id = ? AND project_id = ? FOR UPDATE',
    [defectId, project.id],
  )
  if (!defect) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const row = await selectOne<{ id: string; author_id: string | null }>(
    conn,
    'SELECT id, author_id FROM defect_comments WHERE id = ? AND defect_id = ? FOR UPDATE',
    [commentId, defectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const mine = String(row.author_id) === c.get('auth')?.userId
  if (!mine && !roleCan(project.role, 'defect.delete')) {
    throw new AppError(403, 'FORBIDDEN', 'Only the writer or an Admin can delete this comment.')
  }
  await execute(conn, 'DELETE FROM defect_comments WHERE id = ?', [commentId])
  await writeAudit(conn, c, {
    projectId: project.id,
    entityType: 'defect_comment',
    entityId: commentId,
    action: 'DELETE',
    oldValues: { defect_id: defectId },
  })
}
