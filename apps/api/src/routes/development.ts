import {
  devFeatureDeleteQuerySchema,
  devFeatureRecordSchema,
  devPublicSchema,
  devRowCreateSchema,
  devRowUpdateSchema,
  type DevFeatureDto,
} from '@testboard/shared'
import { Hono } from 'hono'
import type { Pool } from 'mysql2/promise'
import { requirePermission } from '../access/project-access.js'
import { listDevFeatures, oneStoredRow, todayWib, type StoredRow } from '../development/service.js'
import {
  checkFeature,
  insertDevRow,
  recordFeatures,
  updateDevRow,
  type DevRowFields,
} from '../development/write.js'
import { select, selectOne, withTransaction, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { idParam, parseBody, parseWith } from '../lib/validation.js'
import { deleteDevFeature } from '../removal/feature.js'
import type { AppEnv } from '../types.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found.')

async function oneFeature(db: Db, projectId: string, moduleId: string): Promise<DevFeatureDto> {
  const [feature] = await listDevFeatures(db, projectId, moduleId)
  if (!feature) throw notFound()
  return feature
}

/** What an audit entry keeps of a row: its fields and the code of its Fitur. */
const auditOf = (row: StoredRow, featureCode: string) => ({
  feature: featureCode,
  code: row.code,
  phase_label: row.phase_label,
  release_label: row.release_label,
  product_owner: row.product_owner,
  priority: row.priority,
  stage: row.stage,
  status: row.status,
  progress_pct: row.progress_pct,
  dev_pct: row.dev_pct,
  qa_pct: row.qa_pct,
  uat_pct: row.uat_pct,
  target_text: row.target_text,
  follow_up: row.follow_up,
  last_update_on: row.last_update_on,
})

async function lockedRow(db: Db, projectId: string, rowId: string): Promise<StoredRow> {
  const locked = await selectOne(
    db,
    'SELECT id FROM dev_items WHERE id = ? AND project_id = ? FOR UPDATE',
    [rowId, projectId],
  )
  const row = locked ? await oneStoredRow(db, projectId, rowId) : null
  if (!row) throw notFound()
  return row
}

async function featureCode(db: Db, moduleId: string | null): Promise<string> {
  if (!moduleId) return ''
  const found = await selectOne<{ module_code: string }>(
    db,
    'SELECT module_code FROM modules WHERE id = ?',
    [moduleId],
  )
  return found?.module_code ?? ''
}

/**
 * Pengembangan (ADR 0029, ADR 0030): every member of the project reads every Fitur with its
 * progress rows; the people who manage the project record Fitur, add, change and delete rows,
 * and choose which Fitur the public home page shows.
 */
export function developmentRoutes(pool: Pool) {
  const routes = new Hono<AppEnv>()

  routes.get('/', requirePermission('project.read'), async (c) => {
    c.header('Cache-Control', 'no-store')
    return c.json(await listDevFeatures(pool, c.get('project').id))
  })

  routes.get('/features/:moduleId', requirePermission('project.read'), async (c) => {
    c.header('Cache-Control', 'no-store')
    return c.json(await oneFeature(pool, c.get('project').id, idParam(c, 'moduleId')))
  })

  /**
   * "Hapus Fitur": the Fitur leaves the project with its progress rows. Only a Fitur in no Fase
   * and without scenarios can go, so no test result loses its Fitur (ADR 0030).
   */
  routes.delete('/features/:moduleId', requirePermission('module.manage'), async (c) => {
    const query = parseWith(devFeatureDeleteQuerySchema, c.req.query())
    const project = c.get('project')
    const moduleId = idParam(c, 'moduleId')
    await withTransaction(pool, (conn) =>
      deleteDevFeature(conn, c, project.id, moduleId, query.problems_to ?? null),
    )
    return c.body(null, 204)
  })

  /** "Tambah Fitur" and "Catat di Pengembangan": one or many new Fitur, all or nothing. */
  routes.post('/features', requirePermission('module.manage'), async (c) => {
    const project = c.get('project')
    const input = await parseBody(c, devFeatureRecordSchema)
    const ids = await withTransaction(pool, async (conn) => {
      const created = await recordFeatures(conn, project.id, input.features)
      for (const [index, id] of created.entries()) {
        const f = input.features[index]!
        await writeAudit(conn, c, {
          projectId: project.id,
          entityType: 'module',
          entityId: id,
          action: 'CREATE',
          newValues: {
            module_code: f.module_code,
            name: f.name,
            description: f.description ?? null,
            source: 'development',
          },
        })
      }
      return created
    })
    const all = await listDevFeatures(pool, project.id)
    return c.json(
      all.filter((f) => ids.includes(f.module.id)),
      201,
    )
  })

  /** "Tampilkan di Publik" for one Fitur, or for many at once. */
  routes.patch('/public', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const input = await parseBody(c, devPublicSchema)
    const ids = [...new Set(input.module_ids)]
    const changed = await withTransaction(pool, async (conn) => {
      const found = await select<{ id: string; module_code: string; dev_public: number }>(
        conn,
        `SELECT id, module_code, dev_public FROM modules
          WHERE project_id = ? AND id IN (${ids.map(() => '?').join(', ')}) FOR UPDATE`,
        [project.id, ...ids],
      )
      if (found.length !== ids.length) {
        throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
          { field: 'module_ids', message: 'Unknown feature' },
        ])
      }
      const want = input.dev_public ? 1 : 0
      const toChange = found.filter((m) => Number(m.dev_public) !== want)
      for (const m of toChange) {
        await conn.query('UPDATE modules SET dev_public = ? WHERE id = ? AND project_id = ?', [
          want,
          m.id,
          project.id,
        ])
        await writeAudit(conn, c, {
          projectId: project.id,
          entityType: 'module',
          entityId: String(m.id),
          action: 'UPDATE',
          oldValues: { module_code: m.module_code, dev_public: Number(m.dev_public) === 1 },
          newValues: { module_code: m.module_code, dev_public: input.dev_public },
        })
      }
      return toChange.length
    })
    return c.json({ changed })
  })

  routes.post('/rows', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const userId = c.get('auth')?.userId ?? null
    const input = await parseBody(c, devRowCreateSchema)
    const moduleId = await withTransaction(pool, async (conn) => {
      const feature = await checkFeature(conn, project.id, input.module_id)
      const fields: DevRowFields = {
        module_id: feature.id,
        code: input.code,
        phase_label: input.phase_label ?? null,
        title: feature.name,
        release_label: input.release_label ?? null,
        product_owner: input.product_owner ?? null,
        priority: input.priority ?? null,
        stage: input.stage,
        status: input.status,
        progress_pct: input.progress_pct ?? null,
        dev_pct: input.dev_pct ?? null,
        qa_pct: input.qa_pct ?? null,
        uat_pct: input.uat_pct ?? null,
        target_text: input.target_text ?? null,
        follow_up: input.follow_up ?? null,
        last_update_on: input.last_update_on ?? todayWib(),
      }
      const id = await insertDevRow(conn, project.id, userId, fields)
      const created = await oneStoredRow(conn, project.id, id)
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: id,
        action: 'CREATE',
        newValues: created ? auditOf(created, feature.module_code) : null,
      })
      return feature.id
    })
    return c.json(await oneFeature(pool, project.id, moduleId), 201)
  })

  routes.patch('/rows/:rowId', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const userId = c.get('auth')?.userId ?? null
    const rowId = idParam(c, 'rowId')
    const input = await parseBody(c, devRowUpdateSchema)
    const moduleId = await withTransaction(pool, async (conn) => {
      const before = await lockedRow(conn, project.id, rowId)
      const changes: Partial<DevRowFields> = { ...input }
      // Moving a row to another Fitur takes that Fitur's name.
      if (input.module_id !== undefined && input.module_id !== before.module_id) {
        const feature = await checkFeature(conn, project.id, input.module_id)
        changes.module_id = feature.id
        changes.title = feature.name
      } else {
        delete changes.module_id
      }
      // An edit in TestBoard is today's update unless the form says otherwise.
      if (input.last_update_on === undefined) changes.last_update_on = todayWib()
      await updateDevRow(conn, project.id, rowId, userId, changes)
      const after = (await oneStoredRow(conn, project.id, rowId))!
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: rowId,
        action: 'UPDATE',
        oldValues: auditOf(before, await featureCode(conn, before.module_id)),
        newValues: auditOf(after, await featureCode(conn, after.module_id)),
      })
      return after.module_id
    })
    if (!moduleId) throw notFound()
    return c.json(await oneFeature(pool, project.id, moduleId))
  })

  /** Deletes the row only: its Fitur, scenarios and results stay as they are. */
  routes.delete('/rows/:rowId', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const rowId = idParam(c, 'rowId')
    await withTransaction(pool, async (conn) => {
      const before = await lockedRow(conn, project.id, rowId)
      await conn.query('DELETE FROM dev_items WHERE id = ? AND project_id = ?', [rowId, project.id])
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: rowId,
        action: 'DELETE',
        oldValues: auditOf(before, await featureCode(conn, before.module_id)),
      })
    })
    return c.body(null, 204)
  })

  return routes
}
