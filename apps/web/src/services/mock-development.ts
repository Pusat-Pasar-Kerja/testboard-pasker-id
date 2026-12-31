import {
  compareDevFeatures,
  compareNewestRows,
  comparePhaseLabels,
  countResult,
  DEV_STAGES,
  devFeatureRecordSchema,
  devPublicSchema,
  devRowCreateSchema,
  devRowUpdateSchema,
  emptyCounts,
  featureNameKey,
  type DevFeatureDto,
  type DevRowDto,
  type DevStage,
  type ExecutionStatus,
  type Permission,
  type PublicDevProjectDto,
} from '@testboard/shared'
import type { MockDb, MockDevItem, MockExecution, MockProject } from '../mocks/seed'
import { ApiClientError } from './api-client'
import type { DataSource } from './data-source'

type DevelopmentMethods = Pick<
  DataSource,
  | 'listDevFeatures'
  | 'recordDevFeatures'
  | 'deleteDevFeature'
  | 'setDevPublic'
  | 'createDevRow'
  | 'updateDevRow'
  | 'deleteDevRow'
  | 'listPublicDevelopment'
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
const conflict = (details: { field: string; message: string }[]): never => {
  throw new ApiClientError(409, 'CONFLICT', 'Already used', 'mock-request', details)
}

/** Removes in place, so every holder of the list sees the change. */
function drop<T>(list: T[], gone: (item: T) => boolean) {
  for (let i = list.length - 1; i >= 0; i -= 1) if (gone(list[i] as T)) list.splice(i, 1)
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

function rowDto(item: MockDevItem): DevRowDto {
  const { projectId: _projectId, moduleId, title: _title, ...fields } = item
  return { ...fields, module_id: moduleId }
}

function featureDto(db: MockDb, moduleId: string): DevFeatureDto | null {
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
    module: {
      id: m.id,
      module_code: m.module_code,
      name: m.name,
      description: m.description ?? null,
    },
    dev_public: m.dev_public ?? false,
    rows: db.devItems
      .filter((d) => d.moduleId === m.id)
      .map(rowDto)
      .sort(compareNewestRows),
    tests: { scenarios: own.length, qa, uat },
    phases: [...phases.values()].sort(
      (a, b) =>
        (a.id === null ? Infinity : order.indexOf(a.id)) -
        (b.id === null ? Infinity : order.indexOf(b.id)),
    ),
  }
}

/** Every Fitur of a project as the API returns them (also used by the demo download). */
export function devFeatureDtos(db: MockDb, projectId: string): DevFeatureDto[] {
  return db.modules
    .filter((m) => m.projectId === projectId)
    .map((m) => featureDto(db, m.id))
    .filter((f): f is DevFeatureDto => f !== null)
    .sort(compareDevFeatures)
}

/** Demo version of Pengembangan (ADR 0029, ADR 0030): the same rules as the server. */
export function createMockDevelopment(deps: DevelopmentDeps): DevelopmentMethods {
  const { db, delay, project, requireRole } = deps
  const findRow = (projectId: string, rowId: string) =>
    db.devItems.find((d) => d.id === rowId && d.projectId === projectId) ?? notFound()
  const checkFeature = (projectId: string, moduleId: string) =>
    db.modules.find((m) => m.id === moduleId && m.projectId === projectId) ??
    invalid([{ path: ['module_id'], message: 'Unknown feature' }])
  const codeTaken = (projectId: string, code: string, except?: string) =>
    db.devItems.some((d) => d.projectId === projectId && d.code === code && d.id !== except)
  const feature = (moduleId: string) => featureDto(db, moduleId) ?? notFound()

  return {
    listDevFeatures: (code) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'project.read')
        return devFeatureDtos(db, p.id)
      }),

    recordDevFeatures: (code, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'module.manage')
        const parsed = devFeatureRecordSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const own = db.modules.filter((m) => m.projectId === p.id)
        const codes = new Set(own.map((m) => m.module_code.toUpperCase()))
        const names = new Map(own.map((m) => [featureNameKey(m.name), m.module_code]))
        const details: { field: string; message: string }[] = []
        parsed.data.features.forEach((f, index) => {
          if (codes.has(f.module_code)) {
            details.push({ field: `features.${index}.module_code`, message: 'Already used' })
          }
          const same = names.get(featureNameKey(f.name))
          if (same) {
            details.push({
              field: `features.${index}.name`,
              message: `Already recorded as ${same}`,
            })
          }
          codes.add(f.module_code)
          names.set(featureNameKey(f.name), f.module_code)
        })
        if (details.length > 0) conflict(details)
        const ids = parsed.data.features.map((f) => {
          const id = deps.newId()
          db.modules.push({
            id,
            projectId: p.id,
            module_code: f.module_code,
            name: f.name,
            description: f.description ?? null,
            dev_public: false,
          })
          return id
        })
        return ids.map(feature)
      }),

    setDevPublic: (code, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const parsed = devPublicSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const ids = [...new Set(parsed.data.module_ids)]
        const found = db.modules.filter((m) => m.projectId === p.id && ids.includes(m.id))
        if (found.length !== ids.length) {
          return invalid([{ path: ['module_ids'], message: 'Unknown feature' }])
        }
        const changing = found.filter((m) => (m.dev_public ?? false) !== parsed.data.dev_public)
        for (const m of changing) m.dev_public = parsed.data.dev_public
        return { changed: changing.length }
      }),

    createDevRow: (code, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const parsed = devRowCreateSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const data = parsed.data
        const m = checkFeature(p.id, data.module_id)
        if (codeTaken(p.id, data.code)) conflict([{ field: 'code', message: 'Already used' }])
        db.devItems.push({
          id: deps.newId(),
          projectId: p.id,
          moduleId: m.id,
          code: data.code,
          phase_label: data.phase_label ?? null,
          title: m.name,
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
        })
        return feature(m.id)
      }),

    updateDevRow: (code, rowId, input) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const item = findRow(p.id, rowId)
        const parsed = devRowUpdateSchema.safeParse(input)
        if (!parsed.success) return invalid(parsed.error.issues)
        const { module_id: moduleId, ...data } = parsed.data
        if (data.code && codeTaken(p.id, data.code, item.id)) {
          conflict([{ field: 'code', message: 'Already used' }])
        }
        if (moduleId !== undefined && moduleId !== item.moduleId) {
          const m = checkFeature(p.id, moduleId)
          item.moduleId = m.id
          item.title = m.name
        }
        Object.assign(item, data, {
          last_update_on: data.last_update_on === undefined ? todayWib() : data.last_update_on,
          updated_at: new Date().toISOString(),
        })
        return feature(item.moduleId)
      }),

    // Only a Fitur that nothing uses, as on the server: its rows go, its problems move.
    deleteDevFeature: (code, moduleId, problemsTo) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'module.manage')
        const feature =
          db.modules.find((m) => m.id === moduleId && m.projectId === p.id) ?? notFound()
        if (
          problemsTo &&
          (problemsTo === moduleId ||
            !db.modules.some((m) => m.id === problemsTo && m.projectId === p.id))
        ) {
          invalid([{ path: ['problems_to'], message: 'Feature not found in this project' }])
        }
        const used =
          db.cases.some((c) => c.moduleId === feature.id) ||
          db.phaseFeatures.some((f) => f.moduleId === feature.id)
        if (used) conflict([{ field: 'module_id', message: 'FEATURE_IN_USE' }])
        for (const d of db.defects) {
          if (d.projectId === p.id && d.moduleId === feature.id) d.moduleId = problemsTo ?? null
        }
        drop(db.devItems, (i) => i.moduleId === feature.id)
        drop(db.uatFeatures, (f) => f.moduleId === feature.id)
        drop(db.featurePeople, (f) => f.moduleId === feature.id)
        for (const t of db.tables) t.moduleIds = t.moduleIds.filter((id) => id !== feature.id)
        drop(db.modules, (m) => m.id === feature.id)
      }),

    deleteDevRow: (code, rowId) =>
      delay(() => {
        const p = project(code)
        requireRole(p.id, 'devitem.write')
        const item = findRow(p.id, rowId)
        db.devItems.splice(db.devItems.indexOf(item), 1)
      }),

    listPublicDevelopment: () =>
      delay(() => {
        const out: PublicDevProjectDto[] = []
        for (const p of db.projects.filter((x) => !x.archived)) {
          const features = devFeatureDtos(db, p.id)
            .filter((f) => f.dev_public && f.rows.length > 0)
            .map((f) => {
              const newest = f.rows[0]!
              return {
                name: f.module.name,
                phase_label: newest.phase_label?.trim() || null,
                stage: newest.stage,
                target_text: newest.target_text,
              }
            })
            .sort(
              (a, b) =>
                comparePhaseLabels(a.phase_label, b.phase_label) ||
                a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' }),
            )
          if (features.length === 0) continue
          const counts = Object.fromEntries(DEV_STAGES.map((s) => [s, 0])) as Record<
            DevStage,
            number
          >
          for (const f of features) counts[f.stage] += 1
          out.push({ project: { code: p.project_code, name: p.name }, counts, features })
        }
        return out.sort((a, b) => a.project.name.localeCompare(b.project.name, 'id'))
      }),
  }
}
