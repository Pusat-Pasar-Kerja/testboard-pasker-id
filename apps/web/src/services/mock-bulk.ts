import {
  bulkCreateReasonOf,
  bulkReasonOf,
  featureCodesOf,
  prepareBulkRows,
  type BulkCreateInput,
  type BulkCreateList,
  type BulkCreateResult,
  type BulkDeleteInput,
  type BulkDeleteKind,
  type BulkDeleteResult,
  type BulkEffect,
  type BulkOutcome,
  type BulkRefusal,
  type BulkResult,
  type BulkSiteKind,
  type BulkUpdateInput,
  type BulkUpdateKind,
  type CycleStatus,
  type RunStatus,
} from '@testboard/shared'
import type { MockDb } from '../mocks/seed'
import { ApiClientError } from './api-client'
import type { DataSource, SystemRoleChoice } from './data-source'

interface Done {
  outcome: BulkOutcome
  effects?: Partial<Record<BulkEffect, number>>
}

const deleted = (): Done => ({ outcome: 'DELETED' })

/**
 * The demo's bulk delete (ADR 0032): every item goes through the demo's own single-item
 * delete, exactly like the server calls its single-item functions. A dry run is the same call
 * on a throw-away copy of the demo data (see createMockDataSource).
 */
export async function mockBulkDelete(
  ds: DataSource,
  db: MockDb,
  state: MockBulkState,
  code: string,
  kind: BulkDeleteKind,
  input: BulkDeleteInput,
): Promise<BulkDeleteResult> {
  const options = input.options ?? {}
  const projectId = db.projects.find((p) => p.project_code === code)?.id ?? ''
  const uatId = options.uat_id ?? ''
  const caseCode = (caseId: string | undefined) =>
    db.cases.find((c) => c.id === caseId)?.case_code ?? ''

  const label = (id: string): string | undefined => {
    switch (kind) {
      case 'phases':
        return db.cycles.find((x) => x.id === id && x.projectId === projectId)?.cycle_code
      case 'phase_features':
      case 'dev_features':
        return db.modules.find((x) => x.id === id && x.projectId === projectId)?.module_code
      case 'dev_rows':
        return db.devItems.find((x) => x.id === id && x.projectId === projectId)?.code
      case 'scenarios':
        return db.cases.find((x) => x.id === id && x.projectId === projectId)?.case_code
      case 'uats':
        return db.runs.find((x) => x.id === id && x.projectId === projectId)?.name
      case 'participants':
        return db.participants.find((x) => x.id === id && x.runId === uatId)?.name
      case 'tables':
        return db.tables.find((x) => x.id === id && x.runId === uatId)?.name
      case 'run_cases': {
        const row = db.runCases.find((x) => x.id === id && x.runId === uatId)
        return row ? caseCode(row.caseId) : undefined
      }
      case 'executions': {
        const e = db.executions.find((x) => x.id === id)
        const row = db.runCases.find((x) => x.id === e?.runCaseId)
        return e && row ? `${caseCode(row.caseId)} #${e.attempt_number}` : undefined
      }
      case 'defects':
      case 'public_reports':
        return db.defects.find((x) => x.id === id && x.projectId === projectId)?.bug_code
      case 'files':
        return db.files.find((x) => x.id === id && x.projectId === projectId && !x.deleted)
          ?.original_filename
      case 'comments': {
        const defect = db.defects.find((x) => x.id === options.defect_id)
        return defect?.comments.find((x) => x.id === id)?.body.slice(0, 60)
      }
      case 'members':
        return db.users.find((x) => x.id === id)?.email
      case 'suites':
      case 'imports':
        return state.name(kind, id)
    }
  }

  const remove = async (id: string): Promise<Done> => {
    switch (kind) {
      case 'phases': {
        const target = options.move_to
        const moveTo = target === undefined ? undefined : target === 'none' ? null : target
        const { moved } = await ds.deleteCycle(code, id, moveTo)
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
      }
      case 'phase_features': {
        const result = await ds.deleteModule(code, id, options.scope ?? 'all')
        return {
          outcome: 'DELETED',
          effects: {
            deleted_scenarios: result.deleted_scenarios,
            archived_scenarios: result.archived_scenarios,
          },
        }
      }
      case 'dev_features': {
        const rows = db.devItems.filter((x) => x.moduleId === id).length
        const problems = db.defects.filter((x) => x.moduleId === id).length
        await ds.deleteDevFeature(code, id, options.problems_to ?? null)
        return { outcome: 'DELETED', effects: { deleted_rows: rows, moved_problems: problems } }
      }
      case 'dev_rows':
        await ds.deleteDevRow(code, id)
        return deleted()
      case 'scenarios': {
        try {
          await ds.deleteTestCase(code, id)
          return deleted()
        } catch (error) {
          // A scenario with results is evidence: archived with them (ADR 0028).
          if (!(error instanceof ApiClientError) || error.status !== 409) throw error
          const current = await ds.getTestCase(code, id)
          if (current.case_status === 'ARCHIVED') return { outcome: 'UNCHANGED' }
          await ds.archiveTestCase(code, id)
          return { outcome: 'ARCHIVED' }
        }
      }
      case 'uats': {
        const result = await ds.deleteUat(code, id)
        return {
          outcome: 'DELETED',
          effects: {
            moved_results: result.moved_results,
            moved_scenarios: result.moved_scenarios,
          },
        }
      }
      case 'participants':
        await ds.removeUatParticipant(code, uatId, id)
        return deleted()
      case 'tables':
        await ds.deleteWorkshopTable(code, uatId, id)
        return deleted()
      case 'run_cases':
        await ds.removeRunCase(code, uatId, id)
        return deleted()
      case 'executions':
        await ds.deleteExecution(code, id)
        return deleted()
      case 'defects':
        await ds.deleteDefect(code, id)
        return deleted()
      case 'public_reports':
        await ds.deletePublicReport(code, id)
        return deleted()
      case 'files':
        await ds.deleteFile(code, id)
        return deleted()
      case 'suites':
        await ds.deleteSuite(code, id)
        return deleted()
      case 'imports':
        await ds.deleteImport(code, id)
        return deleted()
      case 'comments':
        await ds.deleteDefectComment(code, options.defect_id ?? '', id)
        return deleted()
      case 'members':
        await ds.removeMember(code, id)
        return deleted()
    }
  }

  return runItems(kind, input.ids, label, remove)
}

/** Projects and accounts (Administrasi). */
export async function mockSiteBulkDelete(
  ds: DataSource,
  db: MockDb,
  kind: BulkSiteKind,
  input: BulkDeleteInput,
): Promise<BulkDeleteResult> {
  const label = (id: string) =>
    kind === 'projects'
      ? db.projects.find((x) => x.id === id)?.project_code
      : db.users.find((x) => x.id === id)?.email
  const remove = async (id: string): Promise<Done> => {
    if (kind === 'projects') {
      const p = db.projects.find((x) => x.id === id)
      const effects = {
        deleted_scenarios: db.cases.filter((x) => x.projectId === id).length,
        deleted_problems: db.defects.filter((x) => x.projectId === id).length,
        deleted_uats: db.runs.filter((x) => x.projectId === id).length,
        deleted_files: db.files.filter((x) => x.projectId === id && !x.deleted).length,
      }
      await ds.deleteAdminProject(id, p?.project_code ?? '')
      return { outcome: 'DELETED', effects }
    }
    const result = await ds.deleteUser(id)
    return { outcome: result.mode === 'RETIRED' ? 'RETIRED' : 'DELETED' }
  }
  return runItems(kind, input.ids, label, remove)
}

async function runItems(
  kind: BulkDeleteKind | BulkSiteKind,
  ids: string[],
  label: (id: string) => string | undefined,
  remove: (id: string) => Promise<Done>,
): Promise<BulkDeleteResult> {
  const result: BulkDeleteResult = { outcomes: {}, effects: {}, skipped: [] }
  for (const id of [...new Set(ids)]) {
    const name = label(id)
    if (name === undefined) {
      result.skipped.push({ id, code: '', reason: 'NOT_FOUND' })
      continue
    }
    try {
      const done = await remove(id)
      result.outcomes[done.outcome] = (result.outcomes[done.outcome] ?? 0) + 1
      for (const [key, value] of Object.entries(done.effects ?? {}) as [BulkEffect, number][]) {
        if (value) result.effects[key] = (result.effects[key] ?? 0) + value
      }
    } catch (error) {
      if (!(error instanceof ApiClientError)) throw error
      result.skipped.push({ id, code: name, reason: bulkReasonOf(kind, refusalOf(error)) })
    }
  }
  return result
}

/** A refusal of the demo, in the shape the shared reason helpers read. */
export const refusalOf = (error: ApiClientError): BulkRefusal => ({
  status: error.status,
  code: error.code,
  message: error.message,
  detail: error.details[0]?.message,
})

/** What the demo keeps outside MockDb, read through createMockDataSource. */
export interface MockBulkState {
  /** Kelompok skenario and import jobs by id (their own demo stores). */
  name: (kind: 'suites' | 'imports', id: string) => string | undefined
  /** The names of a project's Kelompok Skenario, in small letters. */
  suiteNames: (projectId: string) => string[]
  /** An account's switch and website role. */
  account: (id: string) => { active: boolean; role: SystemRoleChoice } | undefined
}

type Change = NonNullable<BulkUpdateInput['changes']>

/** Change one field of many items (ADR 0032), each through the demo's single edit. */
export async function mockBulkUpdate(
  ds: DataSource,
  db: MockDb,
  code: string,
  kind: BulkUpdateKind,
  input: BulkUpdateInput,
): Promise<BulkResult> {
  const changes: Change = input.changes
  const projectId = db.projects.find((p) => p.project_code === code)?.id ?? ''
  const uatId = input.options?.uat_id ?? ''
  const label = (id: string) => {
    switch (kind) {
      case 'phases':
        return db.cycles.find((x) => x.id === id && x.projectId === projectId)?.cycle_code
      case 'uats':
        return db.runs.find((x) => x.id === id && x.projectId === projectId)?.name
      case 'participants':
        return db.participants.find((x) => x.id === id && x.runId === uatId)?.name
      case 'tables':
        return db.tables.find((x) => x.id === id && x.runId === uatId)?.name
    }
  }
  const apply = async (id: string): Promise<boolean> => {
    switch (kind) {
      case 'phases': {
        const cycle = db.cycles.find((x) => x.id === id)
        const status = changes.status_code as CycleStatus
        if ((cycle?.status_code ?? 'PLANNED') === status) return false
        await ds.updateCycle(code, id, { status_code: status })
        return true
      }
      case 'uats': {
        const status = changes.status_code as RunStatus
        if (db.runs.find((x) => x.id === id)?.status_code === status) return false
        await ds.changeRunStatus(code, id, status)
        return true
      }
      case 'participants': {
        const group = changes.group_id ?? null
        if ((db.participants.find((x) => x.id === id)?.tableId ?? null) === group) return false
        await ds.updateUatParticipant(code, uatId, id, { group_id: group })
        return true
      }
      case 'tables': {
        const revoked = changes.revoked === true
        if (Boolean(db.tables.find((x) => x.id === id)?.revokedAt) === revoked) return false
        await ds.updateWorkshopTable(code, uatId, id, { revoked })
        return true
      }
    }
  }
  return runUpdates(kind, input.ids, label, apply)
}

/** Projects and accounts (Administrasi): archive, switch off, website role. */
export async function mockSiteBulkUpdate(
  ds: DataSource,
  db: MockDb,
  state: MockBulkState,
  kind: BulkSiteKind,
  input: BulkUpdateInput,
): Promise<BulkResult> {
  const changes: Change = input.changes
  const label = (id: string) =>
    kind === 'projects'
      ? db.projects.find((x) => x.id === id)?.project_code
      : state.account(id) && db.users.find((x) => x.id === id)?.email
  const apply = async (id: string): Promise<boolean> => {
    if (kind === 'projects') {
      const archived = changes.is_archived === true
      if (Boolean(db.projects.find((x) => x.id === id)?.archived) === archived) return false
      await ds.updateAdminProject(id, { is_archived: archived })
      return true
    }
    const account = state.account(id)
    // Like the API: a bulk change leaves the signed-in account alone.
    const own = () => {
      if (id === db.currentUserId) {
        throw new ApiClientError(409, 'CONFLICT', 'Not on your own account.', 'mock-request', [
          { field: 'user', message: 'OWN_ACCOUNT' },
        ])
      }
    }
    if (changes.is_active !== undefined) {
      if (account?.active === changes.is_active) return false
      own()
      await ds.updateUser(id, { is_active: changes.is_active })
      return true
    }
    if (account?.role === changes.system_role) return false
    own()
    await ds.updateUser(id, { system_role: changes.system_role })
    return true
  }
  return runUpdates(kind, input.ids, label, apply)
}

async function runUpdates(
  kind: BulkUpdateKind | BulkSiteKind,
  ids: string[],
  label: (id: string) => string | undefined,
  apply: (id: string) => Promise<boolean>,
): Promise<BulkResult> {
  const result: BulkResult = { updated: 0, unchanged: 0, skipped: [] }
  for (const id of [...new Set(ids)]) {
    const name = label(id)
    if (!name) {
      result.skipped.push({ id, code: '', reason: 'NOT_FOUND' })
      continue
    }
    try {
      if (await apply(id)) result.updated += 1
      else result.unchanged += 1
    } catch (error) {
      if (!(error instanceof ApiClientError)) throw error
      result.skipped.push({ id, code: name, reason: bulkReasonOf(kind, refusalOf(error)) })
    }
  }
  return result
}

/**
 * Add many rows (ADR 0032): the rows are read by the shared rules, then each goes through the
 * demo's single create. A code, e-mail or name that is already taken is skipped as EXISTS.
 */
export async function mockBulkCreate(
  ds: DataSource,
  db: MockDb,
  state: MockBulkState,
  code: string | null,
  list: BulkCreateList,
  input: BulkCreateInput,
): Promise<BulkCreateResult> {
  const projectId = db.projects.find((p) => p.project_code === code)?.id ?? ''
  const result: BulkCreateResult = { created: 0, rows: [] }
  for (const row of prepareBulkRows(list, input.rows)) {
    const skip = (reason: string, field: string) =>
      result.rows.push({ row: row.row, outcome: 'SKIPPED', label: row.label, reason, field })
    if (row.problem) {
      skip(row.problem.reason, row.problem.field)
      continue
    }
    const v = row.values
    try {
      switch (list) {
        case 'members':
          await ds.addMember(code ?? '', {
            email: v.email ?? '',
            display_name: v.display_name || undefined,
            role_code: 'TESTER',
          })
          break
        case 'phases':
          await ds.createCycle(code ?? '', {
            cycle_code: v.cycle_code,
            title: v.title,
            status_code: (v.status_code || 'PLANNED') as CycleStatus,
            starts_on: v.starts_on ?? null,
            ends_on: v.ends_on ?? null,
            description: v.description ?? null,
          })
          break
        case 'uats': {
          const cycle = db.cycles.find(
            (x) => x.projectId === projectId && x.cycle_code === v.cycle_code,
          )
          if (!cycle) {
            skip('UNKNOWN_PHASE', 'cycle_code')
            continue
          }
          const codes = featureCodesOf(v.feature_codes)
          const modules = codes.map((c) =>
            db.modules.find((x) => x.projectId === projectId && x.module_code === c),
          )
          if (modules.some((m) => !m)) {
            skip('UNKNOWN_FEATURE', 'feature_codes')
            continue
          }
          // No codes: every Fitur folder of that Fase, as its page shows them (like the API).
          const moduleIds = codes.length
            ? modules.map((m) => m?.id ?? '')
            : [
                ...new Set([
                  ...db.cases
                    .filter(
                      (x) =>
                        x.projectId === projectId &&
                        x.cycleId === cycle.id &&
                        x.case_status !== 'ARCHIVED',
                    )
                    .map((x) => x.moduleId),
                  ...db.phaseFeatures.filter((x) => x.cycleId === cycle.id).map((x) => x.moduleId),
                ]),
              ]
          if (moduleIds.length === 0) {
            skip('NO_FEATURES', 'feature_codes')
            continue
          }
          // Like the API: one name per UAT within a Fase, whatever the capitals.
          const name = (v.name ?? '').toLowerCase()
          if (
            db.runs.some(
              (x) =>
                x.projectId === projectId &&
                x.cycleId === cycle.id &&
                x.kind !== 'ROUTINE' &&
                x.name.toLowerCase() === name,
            )
          ) {
            skip('EXISTS', 'name')
            continue
          }
          await ds.createUat(code ?? '', {
            cycle_id: cycle.id,
            name: v.name ?? '',
            module_ids: moduleIds,
            starts_at: v.starts_at ?? null,
            ends_at: v.ends_at ?? null,
          })
          break
        }
        case 'suites': {
          const module = v.module_code
            ? db.modules.find((x) => x.projectId === projectId && x.module_code === v.module_code)
            : null
          if (module === undefined) {
            skip('UNKNOWN_FEATURE', 'module_code')
            continue
          }
          if (state.suiteNames(projectId).includes((v.name ?? '').toLowerCase())) {
            skip('EXISTS', 'name')
            continue
          }
          await ds.createSuite(code ?? '', {
            name: v.name ?? '',
            module_id: module?.id ?? null,
            reference_document: v.reference_document ?? null,
            reference_version: v.reference_version ?? null,
          })
          break
        }
        case 'projects':
          await ds.createProject({
            project_code: v.project_code ?? '',
            name: v.name ?? '',
            description: v.description ?? null,
          })
          break
      }
      result.created += 1
      result.rows.push({ row: row.row, outcome: 'CREATED', label: row.label })
    } catch (error) {
      if (!(error instanceof ApiClientError)) throw error
      skip(bulkCreateReasonOf(refusalOf(error)), error.details[0]?.field ?? '')
    }
  }
  return result
}
