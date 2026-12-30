import {
  compareDevItems,
  countResult,
  devItemCreateSchema,
  devItemFeaturesSchema,
  devItemUpdateSchema,
  emptyCounts,
  sumDevTests,
  type DevItemDto,
  type DevItemFeatureDto,
  type ExecutionStatus,
  type Permission,
} from '@testboard/shared'
import type { MockDb, MockDevItem, MockExecution, MockProject } from '../mocks/seed'
import { ApiClientError } from './api-client'
import type { DataSource } from './data-source'

type DevelopmentMethods = Pick<
  DataSource,
  | 'listDevItems'
  | 'getDevItem'
  | 'createDevItem'
  | 'updateDevItem'
  | 'setDevItemFeatures'
  | 'deleteDevItem'
>

export interface DevelopmentDeps {
  db: MockDb
  delay: <T>(value: () => T) => Promise<T>
  project: (code: string) => MockProject
  requireRole: (projectId: string, permission: Permission) => void
  newId: () => string
}

const notFound = (): never => {
  throw new ApiClientError(404, 'NOT_FOUND', 'Not found', 'mock-request')
}
const invalid = (issues: { path: PropertyKey[]; message: string }[]): never => {
  throw new ApiClientError(
    422,
    'VALIDATION_ERROR',
    'The submitted data is invalid.',
    'mock-request',
    issues.map((issue) => ({ field: issue.path.map(String).join('.'), message: issue.message })),
  )
}
const codeTaken = (): never => {
  throw new ApiClientError(409, 'CONFLICT', 'Already used', 'mock-request', [
    { field: 'code', message: 'Already used' },
  ])
}

const todayWib = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)

/** The newest answer of a scenario, without a UAT (qa) or in a UAT (uat), as on the server. */
function latestOf(db: MockDb, caseId: string, kind: 'qa' | 'uat'): ExecutionStatus {
  let best: MockExecution | null = null
  for (const rc of db.runCases.filter((r) => r.caseId === caseId)) {
    const run = db.runs.find((r) => r.id === rc.runId)
    if (!run || (run.kind === 'ROUTINE') !== (kind === 'qa')) continue
    const attempts = db.executions.filter((e) => e.runCaseId === rc.id)
    const last = attempts.reduce<MockExecution | null>(
      (a, b) => (!a || b.attempt_number > a.attempt_number ? b : a),
      null,
    )
    if (!last) continue
    if (
      !best ||
      last.tested_at > best.tested_at ||
      (last.tested_at === best.tested_at && Number(last.id) > Number(best.id))
    ) {
      best = last
    }
  }
  return best?.result_status ?? 'NOT_RUN'
}

function featureDto(db: MockDb, moduleId: string): DevItemFeatureDto | null {
  const m = db.modules.find((x) => x.id === moduleId)
  if (!m) return null
  const every = db.cases.filter((c) => c.moduleId === m.id)
  const own = every.filter((c) => c.case_status !== 'ARCHIVED')
  const qa = emptyCounts()
  const uat = emptyCounts()
  for (const c of own) {
    countResult(qa, latestOf(db, c.id, 'qa'))
    countResult(uat, latestOf(db, c.id, 'uat'))
  }
  const phases = new Map<string, { id: string | null; title: string | null }>()
  for (const c of own) {
    const key = c.cycleId ?? 'none'
    if (!phases.has(key)) {
      phases.set(key, {
        id: c.cycleId,
        title: db.cycles.find((cy) => cy.id === c.cycleId)?.title ?? null,
      })
    }
  }
  for (const folder of db.phaseFeatures.filter((f) => f.moduleId === m.id)) {
    phases.set(folder.cycleId, {
      id: folder.cycleId,
      title: db.cycles.find((cy) => cy.id === folder.cycleId)?.title ?? null,
    })
  }
  if (phases.size === 0 && every.length === 0) phases.set('none', { id: null, title: null })
  const order = db.cycles.map((cy) => cy.id)
  return {
    module: { id: m.id, module_code: m.module_code, name: m.name },
    scenarios: own.length,
    qa,
    uat,
    phases: [...phases.values()].sort(
      (a, b) =>
        (a.id === null ? Infinity : order.indexOf(a.id)) -
        (b.id === null ? Infinity : order.indexOf(b.id)),
    ),
  }
}

function itemDto(db: MockDb, item: MockDevItem): DevItemDto {
  const features = db.devItemFeatures
    .filter((l) => l.itemId === item.id)
    .map((l) => featureDto(db, l.moduleId))
    .filter((f): f is DevItemFeatureDto => f !== null)
    .sort(
      (a, b) =>
        a.module.name.localeCompare(b.module.name, 'id') ||
        a.module.module_code.localeCompare(b.module.module_code),
    )
  const { projectId: _projectId, ...fields } = item
  return { ...fields, features, tests: sumDevTests(features) }
}

/** Every row of a project as the API returns them (also used by the demo download). */
export function devItemDtos(db: MockDb, projectId: string): DevItemDto[] {
  return db.devItems
    .filter((d) => d.projectId === projectId)
    .map((d) => itemDto(db, d))
    .sort(compareDevItems)
}

/** Demo version of Pengembangan (ADR 0029): the same rules as the server. */
export function createMockDevelopment(deps: DevelopmentDeps): DevelopmentMethods {
  const { db, delay, project, requireRole } = deps
  const find = (projectId: string, itemId: string) =>
    db.devItems.find((d) => d.id === itemId && d.projectId === projectId) ?? notFound()
  const checkModules = (projectId: string, moduleIds: string[]) => {
    const unique = [...new Set(moduleIds)]
    if (unique.some((id) => !db.modules.some((m) => m.id === id && m.projectId === projectId))) {
      invalid([{ path: ['module_ids'], message: 'Unknown feature' }])
    }
    return unique
  }
  const setModules = (itemId: string, moduleIds: string[]) => {
    db.devItemFeatures.splice(
      0,
      db.devItemFeatures.length,
      ...db.devItemFeatures.filter((l) => l.itemId !== itemId),
      ...moduleIds.map((moduleId) => ({ itemId, moduleId })),
    )
  }

  return {
    listDevItems: (code) => delay(() => devItemDtos(db, project(code).id)),

    getDevItem: (code, itemId) =>
      delay(() => {
        const p = project(code)
        return itemDto(db, find(p.id, itemId))
      }),

    createDevItem: (code, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const parsed = devItemCreateSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const data = parsed.data
        if (db.devItems.some((d) => d.projectId === p.id && d.code === data.code)) codeTaken()
        const moduleIds = checkModules(p.id, data.module_ids)
        const item: MockDevItem = {
          id: deps.newId(),
          projectId: p.id,
          code: data.code,
          phase_label: data.phase_label ?? null,
          title: data.title,
          release_label: data.release_label ?? null,
          product_owner: data.product_owner ?? null,
          priority: data.priority ?? null,
          stage: data.stage,
          status: data.status,
          progress_pct: data.progress_pct ?? null,
          dev_pct: data.dev_pct ?? null,
          qa_pct: data.qa_pct ?? null,
          uat_pct: data.uat_pct ?? null,
          target_text: data.target_text ?? null,
          follow_up: data.follow_up ?? null,
          last_update_on: data.last_update_on ?? todayWib(),
          updated_at: new Date().toISOString(),
        }
        db.devItems.push(item)
        setModules(item.id, moduleIds)
        return itemDto(db, item)
      }),

    updateDevItem: (code, itemId, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const item = find(p.id, itemId)
        const parsed = devItemUpdateSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const data = parsed.data
        if (
          data.code &&
          db.devItems.some((d) => d.projectId === p.id && d.id !== item.id && d.code === data.code)
        ) {
          codeTaken()
        }
        Object.assign(item, data, {
          last_update_on: data.last_update_on === undefined ? todayWib() : data.last_update_on,
          updated_at: new Date().toISOString(),
        })
        return itemDto(db, item)
      }),

    setDevItemFeatures: (code, itemId, moduleIds) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const item = find(p.id, itemId)
        const parsed = devItemFeaturesSchema.safeParse({ module_ids: moduleIds })
        if (!parsed.success) return invalid(parsed.error.issues)
        setModules(item.id, checkModules(p.id, parsed.data.module_ids))
        return itemDto(db, item)
      }),

    deleteDevItem: (code, itemId) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const item = find(p.id, itemId)
        db.devItems.splice(db.devItems.indexOf(item), 1)
        setModules(item.id, [])
      }),
  }
}
