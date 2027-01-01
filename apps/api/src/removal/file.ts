import type { Context } from 'hono'
import { execute, type Db } from '../db/tx.js'
import { loadFile, usagesOf } from '../files/dto.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv, ProjectAccess } from '../types.js'

const isLead = (role: string) => role === 'ADMIN' || role === 'QA_LEAD'

/**
 * Remove one upload that was never attached (cancelled or mistaken): only the person who
 * uploaded it or a lead may, and a file attached as evidence stays (409). Soft delete. Takes
 * the pool or a connection: the single-item route runs it without a transaction.
 */
export async function removeFile(
  db: Db,
  c: Context<AppEnv>,
  project: Pick<ProjectAccess, 'id' | 'role'>,
  fileId: string,
): Promise<void> {
  const row = await loadFile(db, project.id, fileId)
  const userId = c.get('auth')?.userId ?? ''
  if (!isLead(project.role) && String(row.uploaded_by) !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the uploader or a lead can remove this file.')
  }
  const usages = await usagesOf(db, [String(row.id)])
  if ((usages.get(String(row.id)) ?? []).length > 0) {
    throw new AppError(409, 'CONFLICT', 'This file is attached as evidence and cannot be removed.')
  }
  await execute(db, 'UPDATE file_objects SET deleted_at = UTC_TIMESTAMP(3) WHERE id = ?', [row.id])
  await writeAudit(db, c, {
    projectId: project.id,
    entityType: 'file',
    entityId: String(row.id),
    action: 'DELETE',
  })
}
