import {
  maskedEmail,
  personalDataEraseSchema,
  personalDataSearchSchema,
  type PersonalDataCounts,
  type PersonalDataErased,
  type PersonalDataReport,
} from '@testboard/shared'
import { Hono } from 'hono'
import type { Pool } from 'mysql2/promise'
import { createHash } from 'node:crypto'
import { requireSuperAdmin } from '../auth/middleware.js'
import { revokeUserSessions } from '../auth/sessions.js'
import { execute, select, selectOne, withTransaction, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { parseBody, parseWith } from '../lib/validation.js'
import type { AppEnv } from '../types.js'

const ERASED_NAME = 'Data dihapus'
const ERASED_ACCOUNT = 'Akun dihapus'

/** Login attempts keep only a hash of the e-mail (migration 0005). */
const emailHash = (email: string) =>
  createHash('sha256').update(email.trim().toLowerCase()).digest('hex')

const like = (email: string) => `%${email.replace(/[\\%_]/g, '\\$&')}%`

async function accountOf(db: Db, email: string) {
  return selectOne<{
    id: string
    display_name: string
    is_active: number
    role: 'SUPER_ADMIN' | 'ADMIN' | null
    is_permanent: number
  }>(
    db,
    `SELECT u.id, u.display_name, u.is_active,
            (SELECT r.role_code FROM user_system_roles r
              WHERE r.user_id = u.id AND r.role_code IN ('SUPER_ADMIN', 'ADMIN')
              ORDER BY r.role_code = 'SUPER_ADMIN' DESC LIMIT 1) AS role,
            EXISTS (SELECT 1 FROM user_system_roles r
                     WHERE r.user_id = u.id AND r.role_code = 'SUPER_ADMIN'
                       AND r.is_permanent = 1) AS is_permanent
       FROM users u WHERE u.email = ? AND u.auth_provider <> 'WORKSHOP'`,
    [email],
  )
}

async function countsOf(db: Db, email: string, userId: string | null): Promise<PersonalDataCounts> {
  const one = async (sql: string, params: unknown[]) =>
    Number((await selectOne<{ n: number }>(db, sql, params))?.n ?? 0)
  return {
    results: await one('SELECT COUNT(*) AS n FROM test_executions WHERE reporter_email = ?', [
      email,
    ]),
    table_contacts: await one(
      'SELECT COUNT(*) AS n FROM workshop_table_members WHERE contact_email = ?',
      [email],
    ),
    bug_contacts: await one('SELECT COUNT(*) AS n FROM defects WHERE LOWER(reporter_contact) = ?', [
      email,
    ]),
    recovery_requests: await one(
      `SELECT COUNT(*) AS n FROM account_recovery_requests
        WHERE LOWER(submitted_email) = ? OR LOWER(contact_info) = ? OR user_id <=> ?`,
      [email, email, userId ?? -1],
    ),
    login_records: await one('SELECT COUNT(*) AS n FROM auth_login_attempts WHERE email_hash = ?', [
      emailHash(email),
    ]),
    activity_mentions: await one(
      'SELECT COUNT(*) AS n FROM audit_logs WHERE old_values_json LIKE ? OR new_values_json LIKE ?',
      [like(email), like(email)],
    ),
  }
}

/**
 * "Data pribadi" (ADR 0023), Super Admin only: what is kept about one e-mail, and erasing it
 * when its owner asks. Results and problems stay as project work; the person behind them
 * can no longer be recognised.
 */
export function privacyRoutes(pool: Pool) {
  const routes = new Hono<AppEnv>()

  routes.get('/privacy', async (c) => {
    requireSuperAdmin(c)
    const { email } = parseWith(personalDataSearchSchema, { email: c.req.query('email') ?? '' })
    const account = await accountOf(pool, email)
    const participations = account
      ? Number(
          (
            await selectOne<{ n: number }>(
              pool,
              'SELECT COUNT(*) AS n FROM workshop_table_members WHERE user_id = ?',
              [account.id],
            )
          )?.n ?? 0,
        )
      : 0
    const report: PersonalDataReport = {
      email,
      account: account
        ? {
            id: String(account.id),
            display_name: account.display_name,
            is_active: Number(account.is_active) === 1,
            system_role: account.role,
            is_permanent: Number(account.is_permanent) === 1,
            participations,
          }
        : null,
      counts: await countsOf(pool, email, account ? String(account.id) : null),
    }
    return c.json(report)
  })

  routes.post('/privacy/erase', async (c) => {
    const actor = requireSuperAdmin(c)
    const { email } = await parseBody(c, personalDataEraseSchema)
    const masked = maskedEmail(email)
    const result = await withTransaction(pool, async (conn) => {
      const account = await accountOf(conn, email)
      const userId = account ? String(account.id) : null
      if (userId === actor.userId) {
        throw new AppError(409, 'CONFLICT', 'You cannot erase your own account here.', [
          { field: 'email', message: 'OWN_ACCOUNT' },
        ])
      }
      const keepAccount = Boolean(account && Number(account.is_permanent) === 1)
      if (account && !keepAccount && account.role === 'SUPER_ADMIN') {
        const others = await select(
          conn,
          `SELECT r.user_id FROM user_system_roles r JOIN users u ON u.id = r.user_id
            WHERE r.role_code = 'SUPER_ADMIN' AND u.is_active = 1 AND u.id <> ? FOR UPDATE`,
          [userId],
        )
        if (others.length === 0) {
          throw new AppError(409, 'CONFLICT', 'At least one active Super Admin must remain.')
        }
      }
      const done = async (sql: string, params: unknown[]) =>
        (await execute(conn, sql, params)).affectedRows
      const counts: PersonalDataCounts = {
        results: await done(
          'UPDATE test_executions SET reporter_name = ?, reporter_email = NULL WHERE reporter_email = ?',
          [ERASED_NAME, email],
        ),
        table_contacts: await done(
          'UPDATE workshop_table_members SET contact_email = NULL WHERE contact_email = ?',
          [email],
        ),
        bug_contacts: await done(
          `UPDATE defects SET reporter_contact = NULL, legacy_reporter_name = NULL
            WHERE LOWER(reporter_contact) = ?`,
          [email],
        ),
        recovery_requests: await done(
          `DELETE FROM account_recovery_requests
            WHERE LOWER(submitted_email) = ? OR LOWER(contact_info) = ? OR user_id <=> ?`,
          [email, email, userId ?? -1],
        ),
        login_records: await done('DELETE FROM auth_login_attempts WHERE email_hash = ?', [
          emailHash(email),
        ]),
        // The activity log is the record of who did what: the address is masked, not removed.
        activity_mentions: await done(
          `UPDATE audit_logs
              SET old_values_json = REPLACE(old_values_json, ?, ?),
                  new_values_json = REPLACE(new_values_json, ?, ?)
            WHERE old_values_json LIKE ? OR new_values_json LIKE ?`,
          [email, masked, email, masked, like(email), like(email)],
        ),
      }
      if (userId && !keepAccount) {
        await done(
          `UPDATE users SET display_name = ?, email = ?, password_hash = NULL, is_active = 0
            WHERE id = ?`,
          [ERASED_ACCOUNT, `hapus-${userId}@akun.invalid`, userId],
        )
        await done('DELETE FROM user_system_roles WHERE user_id = ?', [userId])
        await done('DELETE FROM password_reset_links WHERE user_id = ?', [userId])
        await revokeUserSessions(conn, userId)
        await done('DELETE FROM user_sessions WHERE user_id = ?', [userId])
        await done('UPDATE workshop_table_members SET display_name = ? WHERE user_id = ?', [
          ERASED_NAME,
          userId,
        ])
      }
      await writeAudit(conn, c, {
        projectId: null,
        entityType: 'user',
        entityId: userId ?? '0',
        action: 'DELETE',
        newValues: {
          personal_data_erased: masked,
          ...counts,
          account: userId ? (keepAccount ? 'KEPT' : 'ANONYMISED') : 'NONE',
        },
      })
      const erased: PersonalDataErased = {
        email_masked: masked,
        counts,
        account: userId ? (keepAccount ? 'KEPT' : 'ANONYMISED') : 'NONE',
      }
      return erased
    })
    return c.json(result)
  })

  return routes
}
