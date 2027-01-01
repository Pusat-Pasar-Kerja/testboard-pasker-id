import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import type { AppEnv } from '../types.js'
import { removeDefect } from './defect.js'

/**
 * Throw away one report from the public form that nobody reviewed yet (spam, a test, the wrong
 * place). Its photos go with it (ADR 0028); any other problem is "not found".
 */
export async function discardPublicReport(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  defectId: string,
): Promise<{ bug_code: string; title: string }> {
  return removeDefect(
    conn,
    c,
    projectId,
    defectId,
    " AND source_kind = 'PUBLIC' AND reviewed_at IS NULL",
  )
}
