import type { BulkSiteKind, BulkUpdateInput, BulkUpdateKind } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'
import { requireAuth } from '../auth/middleware.js'
import { listUsers, updateAccount, updateProjectAdmin } from '../routes/admin.js'
import { updateCycle } from '../routes/cycles.js'
import { setRunStatus } from '../routes/runs-write.js'
import { updateParticipant, updateTable } from '../routes/uats.js'
import type { AppEnv, ProjectAccess } from '../types.js'
import { invalid, labelMap, marks } from './delete-handlers.js'

export type BulkChanges = BulkUpdateInput['changes']

export interface BulkUpdateContext {
  c: Context<AppEnv>
  project: ProjectAccess
  changes: BulkChanges
  /** The parent UAT of participants and tables, checked once. */
  uatId?: string
}

export interface BulkUpdateHandler {
  labels: (db: Db, ctx: BulkUpdateContext, ids: readonly string[]) => Promise<Map<string, string>>
  /** One item through its single edit; false when it already had the value. */
  update: (conn: PoolConnection, ctx: BulkUpdateContext, id: string) => Promise<boolean>
  /** Lists inside a UAT need it. */
  needsUat?: boolean
}

/** A UAT of this project; anything else is 404, like the single routes. */
export async function uatIn(db: Db, projectId: string, uatId: string | undefined): Promise<string> {
  if (!uatId) throw invalid('options.uat_id', 'REQUIRED')
  const row = await selectOne(
    db,
    "SELECT 1 FROM test_runs WHERE id = ? AND project_id = ? AND run_kind = 'UAT'",
    [uatId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return uatId
}

const uat = (ctx: BulkUpdateContext) => ctx.uatId ?? ''

/** Ubah Sekaligus of the lists in a project (ADR 0032); the schema allows one change. */
export const UPDATE_HANDLERS: Record<BulkUpdateKind, BulkUpdateHandler> = {
  phases: {
    labels: (db, ctx, ids) =>
      labelMap(
        db,
        `SELECT id, cycle_code AS label FROM test_cycles WHERE project_id = ? AND id IN (${marks(ids)})`,
        [ctx.project.id, ...ids],
      ),
    update: (conn, ctx, id) =>
      updateCycle(conn, ctx.c, ctx.project.id, id, {
        status_code: ctx.changes.status_code as 'PLANNED' | 'ACTIVE' | 'COMPLETED',
      }),
  },
  uats: {
    labels: (db, ctx, ids) =>
      labelMap(
        db,
        `SELECT id, name AS label FROM test_runs
          WHERE project_id = ? AND run_kind = 'UAT' AND id IN (${marks(ids)})`,
        [ctx.project.id, ...ids],
      ),
    update: async (conn, ctx, id) => {
      const status = ctx.changes.status_code
      const row = await selectOne<{ status_code: string }>(
        conn,
        'SELECT status_code FROM test_runs WHERE id = ? AND project_id = ?',
        [id, ctx.project.id],
      )
      // The workflow refuses a move to the same status; in a bulk edit that is "already so".
      if (!status || row?.status_code === status) return false
      return setRunStatus(conn, ctx.c, ctx.project.id, id, { status_code: status })
    },
  },
  participants: {
    needsUat: true,
    labels: (db, ctx, ids) =>
      labelMap(
        db,
        `SELECT id, display_name AS label FROM workshop_table_members
          WHERE run_id = ? AND id IN (${marks(ids)})`,
        [uat(ctx), ...ids],
      ),
    update: (conn, ctx, id) =>
      updateParticipant(conn, ctx.c, ctx.project.id, uat(ctx), id, {
        group_id: ctx.changes.group_id ?? null,
      }),
  },
  tables: {
    needsUat: true,
    labels: (db, ctx, ids) =>
      labelMap(
        db,
        `SELECT id, name AS label FROM workshop_tables WHERE run_id = ? AND id IN (${marks(ids)})`,
        [uat(ctx), ...ids],
      ),
    update: (conn, ctx, id) =>
      updateTable(conn, ctx.c, ctx.project.id, uat(ctx), id, {
        revoked: ctx.changes.revoked === true,
      }),
  },
}

export interface SiteUpdateHandler {
  labels: (db: Db, ids: readonly string[]) => Promise<Map<string, string>>
  update: (
    conn: PoolConnection,
    c: Context<AppEnv>,
    changes: BulkChanges,
    id: string,
  ) => Promise<boolean>
}

/** Projects and accounts (Administrasi). */
export const SITE_UPDATE_HANDLERS: Record<BulkSiteKind, SiteUpdateHandler> = {
  projects: {
    labels: (db, ids) =>
      labelMap(db, `SELECT id, project_code AS label FROM projects WHERE id IN (${marks(ids)})`, [
        ...ids,
      ]),
    update: (conn, c, changes, id) =>
      updateProjectAdmin(conn, c, id, { is_archived: changes.is_archived === true }),
  },
  users: {
    labels: (db, ids) =>
      labelMap(
        db,
        `SELECT id, email AS label FROM users
          WHERE auth_provider <> 'WORKSHOP' AND deleted_at IS NULL AND id IN (${marks(ids)})`,
        [...ids],
      ),
    update: async (conn, c, changes, id) => {
      // A bulk change leaves the signed-in account alone: switching it off would end this very
      // session halfway through, and another role would take its own rights away.
      if (id === requireAuth(c).userId) {
        const before = (await listUsers(conn, id))[0]
        const changesRole =
          changes.system_role !== undefined &&
          changes.system_role !== (before?.system_role ?? 'NONE')
        if (changes.is_active === false || changesRole) {
          throw new AppError(409, 'CONFLICT', 'Not on your own account.', [
            { field: 'user', message: 'OWN_ACCOUNT' },
          ])
        }
      }
      return updateAccount(
        conn,
        c,
        id,
        changes.is_active !== undefined
          ? { is_active: changes.is_active }
          : { system_role: changes.system_role },
      )
    },
  },
}
