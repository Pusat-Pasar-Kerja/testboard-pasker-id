import {
  cycleCreateSchema,
  featureCodesOf,
  memberAddSchema,
  projectCreateSchema,
  suiteCreateSchema,
  uatCreateSchema,
  type BulkCreateList,
  type BulkRow,
} from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { select, selectOne } from '../db/tx.js'
import { parseWith } from '../lib/validation.js'
import { createCycle } from '../routes/cycles.js'
import { addMember } from '../routes/members.js'
import { createProject } from '../routes/projects.js'
import { createSuite } from '../routes/suites.js'
import { createUat } from '../routes/uats.js'
import type { AppEnv } from '../types.js'
import { marks } from './delete-handlers.js'
import type { RowSkip } from './run.js'

export interface BulkCreateContext {
  c: Context<AppEnv>
  /** The project of the list; projects themselves are added at website level (null). */
  projectId: string | null
}

type CreateRow = (
  conn: PoolConnection,
  ctx: BulkCreateContext,
  row: BulkRow,
) => Promise<RowSkip | undefined>

const text = (value: string | undefined) => (value ? value : null)

/**
 * Tambah Sekaligus (ADR 0032): every row through the same schema and the same create as the
 * single Add dialog. Codes are resolved to ids here; a code that is not found names its column.
 */
export const CREATE_HANDLERS: Record<BulkCreateList, CreateRow> = {
  members: async (conn, ctx, row) => {
    const input = parseWith(memberAddSchema, {
      email: row.values.email,
      display_name: row.values.display_name || undefined,
      role_code: 'TESTER',
    })
    await addMember(conn, ctx.c, ctx.projectId ?? '', input)
    return undefined
  },

  phases: async (conn, ctx, row) => {
    const v = row.values
    const input = parseWith(cycleCreateSchema, {
      cycle_code: v.cycle_code,
      title: v.title,
      status_code: v.status_code || undefined,
      starts_on: v.starts_on ?? null,
      ends_on: v.ends_on ?? null,
      description: text(v.description),
    })
    await createCycle(conn, ctx.c, ctx.projectId ?? '', input)
    return undefined
  },

  uats: async (conn, ctx, row) => {
    const v = row.values
    const projectId = ctx.projectId ?? ''
    const cycle = await selectOne<{ id: string | number }>(
      conn,
      'SELECT id FROM test_cycles WHERE project_id = ? AND cycle_code = ?',
      [projectId, v.cycle_code],
    )
    if (!cycle) return { reason: 'UNKNOWN_PHASE', field: 'cycle_code' }
    const cycleId = String(cycle.id)
    const codes = featureCodesOf(v.feature_codes)
    let moduleIds: string[]
    if (codes.length > 0) {
      const found = await select<{ id: string | number; module_code: string }>(
        conn,
        `SELECT id, module_code FROM modules WHERE project_id = ? AND module_code IN (${marks(codes)})`,
        [projectId, ...codes],
      )
      if (found.length < codes.length) return { reason: 'UNKNOWN_FEATURE', field: 'feature_codes' }
      const byCode = new Map(found.map((m) => [m.module_code.toUpperCase(), String(m.id)]))
      moduleIds = codes.map((code) => byCode.get(code) ?? '')
    } else {
      // No codes: every Fitur folder of that Fase, as its page shows them: the ones with
      // scenarios there and the ones added with Masukkan Fitur.
      const inPhase = await select<{ module_id: string | number }>(
        conn,
        `SELECT module_id FROM test_cases
          WHERE project_id = ? AND cycle_id = ? AND module_id IS NOT NULL
            AND case_status <> 'ARCHIVED'
         UNION
         SELECT module_id FROM workshop_features WHERE cycle_id = ?
         ORDER BY module_id`,
        [projectId, cycleId, cycleId],
      )
      moduleIds = inPhase.map((m) => String(m.module_id))
    }
    if (moduleIds.length === 0) return { reason: 'NO_FEATURES', field: 'feature_codes' }
    const twin = await selectOne(
      conn,
      `SELECT 1 FROM test_runs WHERE project_id = ? AND cycle_id = ? AND run_kind = 'UAT'
          AND LOWER(name) = LOWER(?)`,
      [projectId, cycleId, v.name],
    )
    if (twin) return { reason: 'EXISTS', field: 'name' }
    const input = parseWith(uatCreateSchema, {
      cycle_id: cycleId,
      name: v.name,
      module_ids: moduleIds,
      starts_at: v.starts_at ?? null,
      ends_at: v.ends_at ?? null,
    })
    await createUat(conn, ctx.c, projectId, input)
    return undefined
  },

  suites: async (conn, ctx, row) => {
    const v = row.values
    const projectId = ctx.projectId ?? ''
    let moduleId: string | null = null
    if (v.module_code) {
      const module = await selectOne<{ id: string | number }>(
        conn,
        'SELECT id FROM modules WHERE project_id = ? AND module_code = ?',
        [projectId, v.module_code],
      )
      if (!module) return { reason: 'UNKNOWN_FEATURE', field: 'module_code' }
      moduleId = String(module.id)
    }
    const twin = await selectOne(
      conn,
      'SELECT 1 FROM test_suites WHERE project_id = ? AND LOWER(name) = LOWER(?)',
      [projectId, v.name],
    )
    if (twin) return { reason: 'EXISTS', field: 'name' }
    const input = parseWith(suiteCreateSchema, {
      name: v.name,
      module_id: moduleId,
      reference_document: text(v.reference_document),
      reference_version: text(v.reference_version),
    })
    await createSuite(conn, ctx.c, projectId, input)
    return undefined
  },

  projects: async (conn, ctx, row) => {
    const v = row.values
    const input = parseWith(projectCreateSchema, {
      project_code: v.project_code,
      name: v.name,
      description: text(v.description),
    })
    await createProject(conn, ctx.c, input)
    return undefined
  },
}
