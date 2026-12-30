import {
  devItemCreateSchema,
  devItemFeaturesSchema,
  devItemUpdateSchema,
  type DevItemDto,
} from '@testboard/shared'
import { Hono } from 'hono'
import type { Pool } from 'mysql2/promise'
import { requirePermission } from '../access/project-access.js'
import { listDevItems, todayWib } from '../development/service.js'
import {
  checkModules,
  insertDevItem,
  setDevItemModules,
  updateDevItem,
  type DevItemFields,
} from '../development/write.js'
import { selectOne, withTransaction, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { idParam, parseBody } from '../lib/validation.js'
import type { AppEnv } from '../types.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found.')

async function oneItem(db: Db, projectId: string, itemId: string): Promise<DevItemDto> {
  const [item] = await listDevItems(db, projectId, itemId)
  if (!item) throw notFound()
  return item
}

/** What an audit entry keeps of an item: its fields and the codes of its features. */
const auditOf = (item: DevItemDto) => ({
  code: item.code,
  phase_label: item.phase_label,
  title: item.title,
  release_label: item.release_label,
  product_owner: item.product_owner,
  priority: item.priority,
  stage: item.stage,
  status: item.status,
  progress_pct: item.progress_pct,
  dev_pct: item.dev_pct,
  qa_pct: item.qa_pct,
  uat_pct: item.uat_pct,
  target_text: item.target_text,
  follow_up: item.follow_up,
  last_update_on: item.last_update_on,
  features: item.features.map((f) => f.module.module_code),
})

/**
 * Pengembangan (ADR 0029): every member of the project reads the rows of the progress
 * workbook; the people who manage the project add, change, link and delete them.
 */
export function developmentRoutes(pool: Pool) {
  const routes = new Hono<AppEnv>()

  routes.get('/', requirePermission('project.read'), async (c) => {
    c.header('Cache-Control', 'no-store')
    return c.json(await listDevItems(pool, c.get('project').id))
  })

  routes.get('/:itemId', requirePermission('project.read'), async (c) => {
    c.header('Cache-Control', 'no-store')
    return c.json(await oneItem(pool, c.get('project').id, idParam(c, 'itemId')))
  })

  routes.post('/', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const userId = c.get('auth')?.userId ?? null
    const input = await parseBody(c, devItemCreateSchema)
    const fields: DevItemFields = {
      code: input.code,
      phase_label: input.phase_label ?? null,
      title: input.title,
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
    const itemId = await withTransaction(pool, async (conn) => {
      await checkModules(conn, project.id, input.module_ids)
      const id = await insertDevItem(conn, project.id, userId, fields)
      await setDevItemModules(conn, id, input.module_ids)
      const created = await oneItem(conn, project.id, id)
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: id,
        action: 'CREATE',
        newValues: auditOf(created),
      })
      return id
    })
    return c.json(await oneItem(pool, project.id, itemId), 201)
  })

  routes.patch('/:itemId', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const userId = c.get('auth')?.userId ?? null
    const itemId = idParam(c, 'itemId')
    const input = await parseBody(c, devItemUpdateSchema)
    await withTransaction(pool, async (conn) => {
      const locked = await selectOne(
        conn,
        'SELECT id FROM dev_items WHERE id = ? AND project_id = ? FOR UPDATE',
        [itemId, project.id],
      )
      if (!locked) throw notFound()
      const before = await oneItem(conn, project.id, itemId)
      const changes: Partial<DevItemFields> = { ...input }
      // An edit in TestBoard is today's update unless the form says otherwise.
      if (input.last_update_on === undefined) changes.last_update_on = todayWib()
      await updateDevItem(conn, project.id, itemId, userId, changes)
      const after = await oneItem(conn, project.id, itemId)
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: itemId,
        action: 'UPDATE',
        oldValues: auditOf(before),
        newValues: auditOf(after),
      })
    })
    return c.json(await oneItem(pool, project.id, itemId))
  })

  /** The features this row heads, as a whole list (add and remove in one go). */
  routes.put('/:itemId/features', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const itemId = idParam(c, 'itemId')
    const input = await parseBody(c, devItemFeaturesSchema)
    await withTransaction(pool, async (conn) => {
      const locked = await selectOne(
        conn,
        'SELECT id FROM dev_items WHERE id = ? AND project_id = ? FOR UPDATE',
        [itemId, project.id],
      )
      if (!locked) throw notFound()
      const before = await oneItem(conn, project.id, itemId)
      await checkModules(conn, project.id, input.module_ids)
      await setDevItemModules(conn, itemId, input.module_ids)
      const after = await oneItem(conn, project.id, itemId)
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: itemId,
        action: 'UPDATE',
        oldValues: { features: before.features.map((f) => f.module.module_code) },
        newValues: { features: after.features.map((f) => f.module.module_code) },
      })
    })
    return c.json(await oneItem(pool, project.id, itemId))
  })

  /** Deletes the row only: its features, scenarios and results stay as they are. */
  routes.delete('/:itemId', requirePermission('devitem.write'), async (c) => {
    const project = c.get('project')
    const itemId = idParam(c, 'itemId')
    await withTransaction(pool, async (conn) => {
      const locked = await selectOne(
        conn,
        'SELECT id FROM dev_items WHERE id = ? AND project_id = ? FOR UPDATE',
        [itemId, project.id],
      )
      if (!locked) throw notFound()
      const before = await oneItem(conn, project.id, itemId)
      await conn.query('DELETE FROM dev_items WHERE id = ? AND project_id = ?', [
        itemId,
        project.id,
      ])
      await writeAudit(conn, c, {
        projectId: project.id,
        entityType: 'dev_item',
        entityId: itemId,
        action: 'DELETE',
        oldValues: auditOf(before),
      })
    })
    return c.body(null, 204)
  })

  return routes
}
