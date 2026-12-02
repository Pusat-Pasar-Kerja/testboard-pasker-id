import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, selectOne } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'
import { filesOf, forgetUnusedFiles } from './files.js'

/**
 * Delete one problem (ADR 0028) with its comments, history, "Saya juga mengalami" and links to
 * results; the results themselves stay. Photos used only by this problem go with it. A
 * duplicate that pointed here becomes a problem of its own again.
 */
export async function removeDefect(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  defectId: string,
  where = '',
): Promise<{ bug_code: string; title: string }> {
  const row = await selectOne<{ bug_code: string; title: string }>(
    conn,
    `SELECT bug_code, title FROM defects WHERE id = ? AND project_id = ?${where} FOR UPDATE`,
    [defectId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const files = await filesOf(conn, 'defect_files', 'defect_id', [defectId])
  await execute(conn, 'DELETE FROM defects WHERE id = ? AND project_id = ?', [defectId, projectId])
  await forgetUnusedFiles(conn, files)
  await writeAudit(conn, c, {
    projectId,
    entityType: 'defect',
    entityId: String(defectId),
    action: 'DELETE',
    oldValues: { bug_code: row.bug_code, title: row.title },
  })
  return row
}
