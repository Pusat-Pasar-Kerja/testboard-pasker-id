import type { BulkSiteKind } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { select, selectOne, type Db } from '../db/tx.js'
import type { FileService } from '../files/pipeline.js'
import { removeAccount } from '../removal/account.js'
import { purgeStoredFiles, removeProject } from '../removal/project.js'
import type { AppEnv } from '../types.js'
import type { BulkItemDone } from './run.js'

export interface SiteBulkContext {
  c: Context<AppEnv>
  afterCommit: (task: () => Promise<void>) => void
}

export interface SiteDeleteHandler {
  labels: (db: Db, ids: readonly string[]) => Promise<Map<string, string>>
  remove: (
    conn: PoolConnection,
    ctx: SiteBulkContext,
    id: string,
    label: string,
  ) => Promise<BulkItemDone>
}

const marks = (ids: readonly string[]) => ids.map(() => '?').join(', ')

async function labelMap(db: Db, sql: string, params: unknown[]): Promise<Map<string, string>> {
  const rows = await select<{ id: string; label: string }>(db, sql, params)
  return new Map(rows.map((row) => [String(row.id), String(row.label)]))
}

/** Projects and accounts (Administrasi, Super Admin only), each through its own delete. */
export function siteDeleteHandlers(files?: FileService): Record<BulkSiteKind, SiteDeleteHandler> {
  return {
    projects: {
      labels: (db, ids) =>
        labelMap(db, `SELECT id, project_code AS label FROM projects WHERE id IN (${marks(ids)})`, [
          ...ids,
        ]),
      remove: async (conn, ctx, id, code) => {
        const counts = await selectOne<{ s: number; p: number; u: number }>(
          conn,
          `SELECT (SELECT COUNT(*) FROM test_cases WHERE project_id = ?) AS s,
                  (SELECT COUNT(*) FROM defects WHERE project_id = ?) AS p,
                  (SELECT COUNT(*) FROM test_runs WHERE project_id = ? AND run_kind = 'UAT') AS u`,
          [id, id, id],
        )
        // The typed count confirms the whole selection, so each project passes its own code.
        const removed = await removeProject(conn, ctx.c, id, code)
        if (files) ctx.afterCommit(() => purgeStoredFiles(files.storage, removed.objectKeys))
        return {
          outcome: 'DELETED',
          effects: {
            deleted_scenarios: Number(counts?.s ?? 0),
            deleted_problems: Number(counts?.p ?? 0),
            deleted_uats: Number(counts?.u ?? 0),
            deleted_files: removed.objectKeys.length,
          },
        }
      },
    },
    users: {
      labels: (db, ids) =>
        labelMap(
          db,
          `SELECT id, email AS label FROM users
            WHERE auth_provider <> 'WORKSHOP' AND deleted_at IS NULL AND id IN (${marks(ids)})`,
          [...ids],
        ),
      remove: async (conn, ctx, id) => {
        const result = await removeAccount(conn, ctx.c, id)
        return { outcome: result.mode === 'RETIRED' ? 'RETIRED' : 'DELETED' }
      },
    },
  }
}
