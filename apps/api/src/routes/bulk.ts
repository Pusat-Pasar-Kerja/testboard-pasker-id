import {
  BULK_CREATE_KINDS,
  BULK_CREATE_PERMISSIONS,
  BULK_DELETE_KINDS,
  BULK_DELETE_PERMISSIONS,
  BULK_SITE_KINDS,
  BULK_UPDATE_KINDS,
  BULK_UPDATE_PERMISSIONS,
  bulkChangeProblem,
  bulkCreateReasonOf,
  bulkCreateSchema,
  bulkDeleteSchema,
  bulkReasonOf,
  bulkUpdateSchema,
  isOneOf,
  prepareBulkRows,
  roleCan,
  type BulkCreateList,
  type BulkDeleteKind,
  type BulkSiteKind,
  type Permission,
} from '@testboard/shared'
import { Hono, type Context } from 'hono'
import type { Pool } from 'mysql2/promise'
import { requireAdmin, requireSuperAdmin } from '../auth/middleware.js'
import { CREATE_HANDLERS } from '../bulk/create-handlers.js'
import { deleteHandlers, invalid, type BulkDeleteContext } from '../bulk/delete-handlers.js'
import { runBulkCreate, runBulkDelete, runBulkUpdate } from '../bulk/run.js'
import { siteDeleteHandlers, type SiteBulkContext } from '../bulk/site-handlers.js'
import {
  SITE_UPDATE_HANDLERS,
  UPDATE_HANDLERS,
  uatIn,
  type BulkUpdateContext,
} from '../bulk/update-handlers.js'
import type { FileService } from '../files/pipeline.js'
import type { ImportStore } from '../imports/analyze.js'
import { AppError } from '../lib/errors.js'
import { parseBody } from '../lib/validation.js'
import type { AppEnv, ProjectAccess } from '../types.js'

const isDeleteKind = isOneOf(BULK_DELETE_KINDS)
const isUpdateKind = isOneOf(BULK_UPDATE_KINDS)
const isCreateKind = isOneOf(BULK_CREATE_KINDS)
const isSiteKind = isOneOf(BULK_SITE_KINDS)

/** Runs the tasks that touch the disk once the transaction is committed; a failure is logged. */
export async function runAfterCommit(tasks: (() => Promise<void>)[]) {
  for (const task of tasks) {
    try {
      await task()
    } catch (error) {
      console.error('[testboard-api] bulk cleanup after commit failed', error)
    }
  }
}

const refusalOf = (error: AppError) => ({
  status: error.status,
  code: error.code,
  message: error.message,
  detail: error.details[0]?.message,
})

/** The reason shown for an item the rules refused, worded per list (shared with the demo). */
const reasonFor = (kind: BulkDeleteKind | BulkSiteKind) => (error: AppError) =>
  bulkReasonOf(kind, refusalOf(error))

const createReason = (error: AppError) => bulkCreateReasonOf(refusalOf(error))

function kindOf<K extends string>(c: Context<AppEnv>, guard: (value: string) => value is K): K {
  const kind = c.req.param('kind') ?? ''
  if (!guard(kind)) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return kind
}

function allow(project: ProjectAccess, permission: Permission) {
  if (!roleCan(project.role, permission)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.')
  }
}

/**
 * Bulk add, edit and delete on the lists of one project (ADR 0032), mounted at
 * /projects/:projectCode/bulk. The permission is the one the single-item route asks for.
 */
export function bulkRoutes(pool: Pool, imports: ImportStore) {
  const routes = new Hono<AppEnv>()
  const handlers = deleteHandlers({ imports })

  routes.post('/:kind/delete', async (c) => {
    const kind = kindOf(c, isDeleteKind)
    const handler = handlers[kind]
    const project = c.get('project')
    allow(project, BULK_DELETE_PERMISSIONS[kind])
    const body = await parseBody(c, bulkDeleteSchema)
    const tasks: (() => Promise<void>)[] = []
    const ctx: BulkDeleteContext = {
      c,
      project,
      options: body.options ?? {},
      afterCommit: (task) => tasks.push(task),
    }
    const result = await runBulkDelete({
      pool,
      ids: body.ids,
      labels: await handler.labels(pool, ctx, body.ids),
      dryRun: body.dry_run,
      prepare: (conn) => handler.prepare?.(conn, ctx, body.ids) ?? Promise.resolve(),
      work: (conn, id) => handler.remove(conn, ctx, id),
      reason: reasonFor(kind),
    })
    if (!body.dry_run) await runAfterCommit(tasks)
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  routes.post('/:kind/update', async (c) => {
    const kind = kindOf(c, isUpdateKind)
    const handler = UPDATE_HANDLERS[kind]
    const project = c.get('project')
    allow(project, BULK_UPDATE_PERMISSIONS[kind])
    const body = await parseBody(c, bulkUpdateSchema)
    const problem = bulkChangeProblem(kind, body.changes)
    if (problem) throw invalid('changes', problem)
    const ctx: BulkUpdateContext = {
      c,
      project,
      changes: body.changes,
      uatId: handler.needsUat ? await uatIn(pool, project.id, body.options?.uat_id) : undefined,
    }
    const result = await runBulkUpdate({
      pool,
      ids: body.ids,
      labels: await handler.labels(pool, ctx, body.ids),
      work: (conn, id) => handler.update(conn, ctx, id),
      reason: reasonFor(kind),
    })
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  routes.post('/:kind/create', async (c) => {
    const kind = kindOf(c, isCreateKind)
    const project = c.get('project')
    allow(project, BULK_CREATE_PERMISSIONS[kind])
    const body = await parseBody(c, bulkCreateSchema)
    const result = await runBulkCreate({
      pool,
      rows: prepareBulkRows(kind, body.rows),
      dryRun: body.dry_run,
      work: (conn, row) => CREATE_HANDLERS[kind](conn, { c, projectId: project.id }, row),
      reason: createReason,
    })
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  return routes
}

/**
 * Projects and accounts (Administrasi), mounted at /admin/bulk. The rights follow the single
 * routes: projects are archived and added by Admins, deletes and accounts are for the Super
 * Admin, and a delete carries the number the Super Admin typed, so a slip deletes nothing.
 */
export function adminBulkRoutes(pool: Pool, files?: FileService) {
  const routes = new Hono<AppEnv>()
  const handlers = siteDeleteHandlers(files)

  routes.post('/:kind/delete', async (c) => {
    requireSuperAdmin(c)
    const kind = kindOf(c, isSiteKind)
    const handler = handlers[kind]
    const body = await parseBody(c, bulkDeleteSchema)
    const typed = body.options?.confirm_count
    if (typed === undefined || typed < body.ids.length) {
      throw invalid('options.confirm_count', 'REQUIRED')
    }
    const tasks: (() => Promise<void>)[] = []
    const ctx: SiteBulkContext = { c, afterCommit: (task) => tasks.push(task) }
    const labels = await handler.labels(pool, body.ids)
    const result = await runBulkDelete({
      pool,
      ids: body.ids,
      labels,
      dryRun: body.dry_run,
      work: (conn, id) => handler.remove(conn, ctx, id, labels.get(id) ?? ''),
      reason: reasonFor(kind),
    })
    if (!body.dry_run) await runAfterCommit(tasks)
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  routes.post('/:kind/update', async (c) => {
    const kind = kindOf(c, isSiteKind)
    if (kind === 'projects') requireAdmin(c)
    else requireSuperAdmin(c)
    const handler = SITE_UPDATE_HANDLERS[kind]
    const body = await parseBody(c, bulkUpdateSchema)
    const problem = bulkChangeProblem(kind, body.changes)
    if (problem) throw invalid('changes', problem)
    const result = await runBulkUpdate({
      pool,
      ids: body.ids,
      labels: await handler.labels(pool, body.ids),
      work: (conn, id) => handler.update(conn, c, body.changes, id),
      reason: reasonFor(kind),
    })
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  routes.post('/projects/create', async (c) => {
    requireAdmin(c)
    const body = await parseBody(c, bulkCreateSchema)
    const list: BulkCreateList = 'projects'
    const result = await runBulkCreate({
      pool,
      rows: prepareBulkRows(list, body.rows),
      dryRun: body.dry_run,
      work: (conn, row) => CREATE_HANDLERS[list](conn, { c, projectId: null }, row),
      reason: createReason,
    })
    c.header('Cache-Control', 'no-store')
    return c.json(result)
  })

  return routes
}
