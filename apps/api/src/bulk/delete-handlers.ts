import type { BulkDeleteInput, BulkDeleteKind } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { select, selectOne, type Db } from '../db/tx.js'
import type { ImportStore } from '../imports/analyze.js'
import { AppError } from '../lib/errors.js'
import { removeComment } from '../removal/comment.js'
import { removeDefect } from '../removal/defect.js'
import { removeDevRow } from '../removal/dev-row.js'
import { removeExecutionChecked } from '../removal/execution.js'
import { deleteDevFeature, featureScope, removeFeature } from '../removal/feature.js'
import { removeFile } from '../removal/file.js'
import { removeImportJob } from '../removal/import-job.js'
import { removeMember } from '../removal/member.js'
import { removeParticipant } from '../removal/participant.js'
import { removePhase } from '../removal/phase.js'
import { discardPublicReport } from '../removal/public-report.js'
import { removeRunCase } from '../removal/run-case.js'
import { removeScenario } from '../removal/scenario.js'
import { removeSuite } from '../removal/suite.js'
import { removeTable } from '../removal/table.js'
import { removeUat } from '../removal/uat.js'
import type { AppEnv, ProjectAccess } from '../types.js'
import type { BulkItemDone } from './run.js'

export type BulkOptions = NonNullable<BulkDeleteInput['options']>

export interface BulkDeleteContext {
  c: Context<AppEnv>
  project: ProjectAccess
  options: BulkOptions
  /** Work outside the database (files on disk), run only after the transaction committed. */
  afterCommit: (task: () => Promise<void>) => void
}

export interface BulkDeleteHandler {
  /** Label (code or name) of every id that belongs to this project (and parent, if any). */
  labels: (db: Db, ctx: BulkDeleteContext, ids: readonly string[]) => Promise<Map<string, string>>
  /** Checks shared by every item; a failure fails the whole request. */
  prepare?: (conn: PoolConnection, ctx: BulkDeleteContext, ids: readonly string[]) => Promise<void>
  remove: (conn: PoolConnection, ctx: BulkDeleteContext, id: string) => Promise<BulkItemDone>
}

export const marks = (ids: readonly string[]) => ids.map(() => '?').join(', ')

export async function labelMap(
  db: Db,
  sql: string,
  params: unknown[],
): Promise<Map<string, string>> {
  const rows = await select<{ id: string; label: string | null }>(db, sql, params)
  return new Map(rows.map((row) => [String(row.id), String(row.label ?? '')]))
}

export const invalid = (field: string, message: string) =>
  new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [{ field, message }])

function required<K extends keyof BulkOptions>(ctx: BulkDeleteContext, key: K) {
  const value = ctx.options[key]
  if (value === undefined || value === null) throw invalid(`options.${key}`, 'REQUIRED')
  return value as NonNullable<BulkOptions[K]>
}

/** The parent UAT must be a UAT of this project. */
async function uatOf(db: Db, ctx: BulkDeleteContext): Promise<string> {
  const uatId = required(ctx, 'uat_id')
  const row = await selectOne(
    db,
    "SELECT 1 FROM test_runs WHERE id = ? AND project_id = ? AND run_kind = 'UAT'",
    [uatId, ctx.project.id],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return uatId
}

const done = (outcome: BulkItemDone['outcome'] = 'DELETED'): BulkItemDone => ({ outcome })

/** Every project list with Hapus Sekaligus, each calling its own single-item delete (ADR 0032). */
export function deleteHandlers(deps: {
  imports: ImportStore
}): Record<BulkDeleteKind, BulkDeleteHandler> {
  return {
    phases: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, cycle_code AS label FROM test_cycles WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      prepare: async (_conn, ctx, ids) => {
        const target = ctx.options.move_to
        // The contents cannot move into a Fase that is deleted in the same go.
        if (target && target !== 'none' && ids.includes(target))
          throw invalid('move_to', 'SELECTED')
      },
      remove: async (conn, ctx, id) => {
        const target = ctx.options.move_to
        const moveTo = target === undefined ? undefined : target === 'none' ? null : target
        const { moved } = await removePhase(conn, ctx.c, ctx.project.id, id, moveTo)
        return {
          outcome: 'DELETED',
          effects: {
            moved_features: moved.features,
            moved_scenarios: moved.scenarios,
            moved_uats: moved.uats,
            moved_problems: moved.problems,
            moved_results: moved.results,
          },
        }
      },
    },

    phase_features: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, module_code AS label FROM modules WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      prepare: async (_conn, ctx) => {
        required(ctx, 'scope')
      },
      remove: async (conn, ctx, id) => {
        const scope = featureScope(required(ctx, 'scope'))
        const result = await removeFeature(conn, ctx.c, ctx.project.id, id, scope)
        return {
          outcome: 'DELETED',
          effects: {
            deleted_scenarios: result.deleted_scenarios,
            archived_scenarios: result.archived_scenarios,
          },
        }
      },
    },

    dev_features: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, module_code AS label FROM modules WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      prepare: async (_conn, ctx, ids) => {
        const target = ctx.options.problems_to
        if (target && ids.includes(target)) throw invalid('problems_to', 'SELECTED')
      },
      remove: async (conn, ctx, id) => {
        const counts = await selectOne<{ rows_n: number; problems_n: number }>(
          conn,
          `SELECT (SELECT COUNT(*) FROM dev_items WHERE project_id = ? AND module_id = ?) AS rows_n,
                (SELECT COUNT(*) FROM defects WHERE project_id = ? AND module_id = ?) AS problems_n`,
          [ctx.project.id, id, ctx.project.id, id],
        )
        await deleteDevFeature(conn, ctx.c, ctx.project.id, id, ctx.options.problems_to ?? null)
        return {
          outcome: 'DELETED',
          effects: {
            deleted_rows: Number(counts?.rows_n ?? 0),
            moved_problems: Number(counts?.problems_n ?? 0),
          },
        }
      },
    },

    dev_rows: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, item_code AS label FROM dev_items WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeDevRow(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },

    scenarios: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, case_code AS label FROM test_cases WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      // A scenario with results is evidence: it is archived with them, as ADR 0028 promises.
      remove: async (conn, ctx, id) => ({
        outcome: await removeScenario(conn, ctx.c, ctx.project.id, id, { archiveIfTested: true }),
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
      remove: async (conn, ctx, id) => {
        const result = await removeUat(conn, ctx.c, ctx.project.id, id)
        return {
          outcome: 'DELETED',
          effects: {
            moved_results: result.moved_results,
            moved_scenarios: result.moved_scenarios,
          },
        }
      },
    },

    participants: {
      labels: async (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, display_name AS label FROM workshop_table_members
          WHERE run_id = ? AND id IN (${marks(ids)})`,
          [await uatOf(db, ctx), ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeParticipant(conn, ctx.c, ctx.project.id, required(ctx, 'uat_id'), id)
        return done()
      },
    },

    tables: {
      labels: async (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, name AS label FROM workshop_tables WHERE run_id = ? AND id IN (${marks(ids)})`,
          [await uatOf(db, ctx), ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeTable(conn, ctx.c, ctx.project.id, required(ctx, 'uat_id'), id)
        return done()
      },
    },

    run_cases: {
      labels: async (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT trc.id, tc.case_code AS label
           FROM test_run_cases trc JOIN test_cases tc ON tc.id = trc.test_case_id
          WHERE trc.test_run_id = ? AND trc.id IN (${marks(ids)})`,
          [await uatOf(db, ctx), ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeRunCase(conn, ctx.c, ctx.project.id, required(ctx, 'uat_id'), id)
        return done()
      },
    },

    executions: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT e.id, CONCAT(tc.case_code, ' #', e.attempt_number) AS label
           FROM test_executions e
           JOIN test_run_cases trc ON trc.id = e.run_case_id
           JOIN test_cases tc ON tc.id = trc.test_case_id
          WHERE tc.project_id = ? AND e.id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeExecutionChecked(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },

    defects: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, bug_code AS label FROM defects WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeDefect(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },

    public_reports: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, bug_code AS label FROM defects
          WHERE project_id = ? AND source_kind = 'PUBLIC' AND reviewed_at IS NULL
            AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await discardPublicReport(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },

    files: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, original_filename AS label FROM file_objects
          WHERE project_id = ? AND deleted_at IS NULL AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeFile(conn, ctx.c, ctx.project, id)
        return done()
      },
    },

    suites: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, name AS label FROM test_suites WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeSuite(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },

    imports: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT id, original_filename AS label FROM import_jobs
          WHERE project_id = ? AND id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        const { jobId } = await removeImportJob(conn, ctx.project.id, id)
        // The staged upload on disk goes only once the delete is committed.
        ctx.afterCommit(() => deps.imports.remove(jobId))
        return done()
      },
    },

    comments: {
      labels: async (db, ctx, ids) => {
        const defectId = required(ctx, 'defect_id')
        const owner = await selectOne(db, 'SELECT 1 FROM defects WHERE id = ? AND project_id = ?', [
          defectId,
          ctx.project.id,
        ])
        if (!owner) throw new AppError(404, 'NOT_FOUND', 'Not found.')
        // A comment has no code: its first words name it in the report.
        return labelMap(
          db,
          `SELECT id, LEFT(body, 60) AS label FROM defect_comments
          WHERE defect_id = ? AND id IN (${marks(ids)})`,
          [defectId, ...ids],
        )
      },
      remove: async (conn, ctx, id) => {
        await removeComment(conn, ctx.c, ctx.project, required(ctx, 'defect_id'), id)
        return done()
      },
    },

    members: {
      labels: (db, ctx, ids) =>
        labelMap(
          db,
          `SELECT u.id, u.email AS label FROM project_members pm JOIN users u ON u.id = pm.user_id
          WHERE pm.project_id = ? AND u.id IN (${marks(ids)})`,
          [ctx.project.id, ...ids],
        ),
      remove: async (conn, ctx, id) => {
        await removeMember(conn, ctx.c, ctx.project.id, id)
        return done()
      },
    },
  }
}
