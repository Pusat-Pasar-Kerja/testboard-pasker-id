import type { AccountHistoryDto } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { revokeUserSessions } from '../auth/sessions.js'
import { execute, selectOne, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'

/** What an account has done, so its deletion can be explained before it happens. */
export async function accountHistory(db: Db, userId: string): Promise<AccountHistoryDto> {
  const row = await selectOne<{
    results: number
    problems: number
    comments: number
    scenarios: number
    projects: number
    other: number
  }>(
    db,
    `SELECT
       (SELECT COUNT(*) FROM test_executions WHERE tester_id = ?) AS results,
       (SELECT COUNT(*) FROM defects WHERE reported_by = ?) AS problems,
       (SELECT COUNT(*) FROM defect_comments WHERE author_id = ?) AS comments,
       (SELECT COUNT(*) FROM test_cases WHERE created_by = ? OR updated_by = ?) AS scenarios,
       (SELECT COUNT(*) FROM project_members WHERE user_id = ?) AS projects,
       (SELECT COUNT(*) FROM defect_status_history WHERE changed_by = ?)
         + (SELECT COUNT(*) FROM test_case_revisions WHERE changed_by = ?)
         + (SELECT COUNT(*) FROM file_objects WHERE uploaded_by = ?)
         + (SELECT COUNT(*) FROM defect_confirmations WHERE user_id = ?)
         + (SELECT COUNT(*) FROM audit_logs WHERE actor_id = ?
              AND action_code NOT IN ('LOGIN', 'LOGOUT', 'PASSWORD_CHANGE', 'PASSWORD_RESET', 'ACTIVATE'))
         AS other`,
    [userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId],
  )
  const n = (value: unknown) => Number(value ?? 0)
  return {
    results: n(row?.results),
    problems: n(row?.problems),
    comments: n(row?.comments),
    scenarios: n(row?.scenarios),
    projects: n(row?.projects),
    removable:
      n(row?.results) + n(row?.problems) + n(row?.comments) + n(row?.scenarios) + n(row?.other) ===
      0,
  }
}

/**
 * Delete an account (ADR 0028, Super Admin). One that never did anything goes completely. One
 * that did keeps its name on that work (results, problems, comments) so the history still says
 * who did what, but it leaves every project and UAT, can never sign in again, frees its e-mail
 * for a new account and disappears from the account list.
 */
export async function removeAccount(
  conn: PoolConnection,
  c: Context<AppEnv>,
  userId: string,
): Promise<{ display_name: string; mode: 'REMOVED' | 'RETIRED' }> {
  const row = await selectOne<{ display_name: string; email: string; is_permanent: number }>(
    conn,
    `SELECT u.display_name, u.email,
            EXISTS (SELECT 1 FROM user_system_roles r
                     WHERE r.user_id = u.id AND r.is_permanent = 1) AS is_permanent
       FROM users u
      WHERE u.id = ? AND u.auth_provider <> 'WORKSHOP' AND u.deleted_at IS NULL
      FOR UPDATE`,
    [userId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (Number(row.is_permanent) === 1) {
    throw new AppError(
      409,
      'CONFLICT',
      'The permanent Super Admin cannot be revoked or deactivated.',
    )
  }
  if (c.get('auth')?.userId === String(userId)) {
    throw new AppError(409, 'CONFLICT', 'You cannot delete your own account.')
  }
  const history = await accountHistory(conn, userId)
  // UAT places and pending sign-in links go in both cases.
  await execute(conn, 'DELETE FROM workshop_table_members WHERE user_id = ?', [userId])
  await execute(conn, 'DELETE FROM password_reset_links WHERE user_id = ?', [userId])
  let mode: 'REMOVED' | 'RETIRED'
  if (history.removable) {
    await execute(conn, 'DELETE FROM users WHERE id = ?', [userId])
    mode = 'REMOVED'
  } else {
    await revokeUserSessions(conn, String(userId))
    await execute(conn, 'DELETE FROM user_system_roles WHERE user_id = ?', [userId])
    await execute(conn, 'DELETE FROM project_members WHERE user_id = ?', [userId])
    await execute(
      conn,
      `UPDATE users
          SET is_active = 0, deleted_at = UTC_TIMESTAMP(3), password_hash = NULL,
              email = CONCAT('dihapus-', id, '@akun.invalid')
        WHERE id = ?`,
      [userId],
    )
    mode = 'RETIRED'
  }
  await writeAudit(conn, c, {
    projectId: null,
    entityType: 'user',
    entityId: String(userId),
    action: 'DELETE',
    oldValues: { display_name: row.display_name, email: row.email },
    newValues: { mode, ...history },
  })
  return { display_name: row.display_name, mode }
}
