import {
  BUG_COLUMNS,
  canTransitionDefect,
  codeFromLabel,
  defaultDefectPriority,
  defaultDefectSeverity,
  defaultDefectStatus,
  defectRecordSchema,
  emailSchema,
  executionRecordSchema,
  normalizePriority,
  normalizeResultStatus,
  normalizeTestType,
  parseWibTime,
  readTransferSheet,
  RECORDABLE_RESULTS,
  RESULT_COLUMNS,
  SCENARIO_COLUMNS,
  testCaseCreateSchema,
  testCaseUpdateSchema,
  type BugKey,
  type DefectPriority,
  type DefectSeverity,
  type DefectStatus,
  type ReadRow,
  type RecordableResult,
  type ScenarioKey,
  type TestCasePriority,
  type TestType,
  type HeldFeature,
  type TransferColumn,
  type TransferMessage,
  type TransferPreviewRow,
} from '@testboard/shared'
import type { Context } from 'hono'
import type { Pool, PoolConnection } from 'mysql2/promise'
import { execute, insertedId, select, withTransaction, type Db } from '../db/tx.js'
import { linkFiles } from '../files/attach.js'
import { AppError } from '../lib/errors.js'
import {
  applyDefectStatus,
  applyDefectUpdate,
  insertDefect,
  type DefectCreateBody,
} from '../routes/defects-write.js'
import { recordExecution } from '../routes/run-cases.js'
import { applyCaseUpdate, createCase } from '../routes/test-cases.js'
import type { AppEnv } from '../types.js'
import { caseForRun, ensureRoutineRunCase, freeRunCode, placeInRun } from '../uat/routine.js'
import { SourceError, type AttachedFiles, type ImportFiles, type ImportSource } from './source.js'

export interface ImportContext {
  pool: Pool
  c: Context<AppEnv>
  project: { id: string; code: string }
  userId: string
  source: ImportSource
  files: ImportFiles
}

export interface PlannedRow<P> extends TransferPreviewRow {
  payload?: P
  /** Cells naming files (links or paths in the ZIP). */
  fileCells: (string | undefined)[]
  /** Files the existing item already has: the same ones are not added again (v1.12.1). */
  attached?: AttachedFiles
}

export interface Plan<P> {
  rows: PlannedRow<P>[]
  files: { linked: number; inZip: number; missing: number }
  /** Fitur the file names that are not in Pengembangan yet (ADR 0030); their rows wait. */
  held?: Map<string, HeldFeature>
}

/**
 * A row naming a Fitur that is not recorded in Pengembangan waits (ADR 0030): a typo never
 * becomes a new Fitur. The preview lists the Fitur so it can be recorded, then checked again.
 */
function holdRow<P>(
  plan: Plan<P>,
  base: Omit<PlannedRow<P>, 'action'>,
  module: { code: string; name: string },
) {
  plan.held ??= new Map()
  const known = plan.held.get(module.code)
  plan.held.set(module.code, {
    module_code: module.code,
    name: known?.name ?? module.name.slice(0, 200),
    rows: (known?.rows ?? 0) + 1,
  })
  plan.rows.push({
    ...base,
    action: 'SKIP',
    messages: [msg('warning', 'FEATURE_NOT_RECORDED', module.code)],
  })
}

const CODE = /^[A-Z0-9][A-Z0-9_.-]{1,99}$/
const MODULE = /^[A-Z0-9][A-Z0-9_-]{0,39}$/
const plain = (text: string | null | undefined) =>
  (text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const msg = (level: TransferMessage['level'], code: string, value?: string): TransferMessage =>
  value === undefined ? { level, code } : { level, code, value }
const blankToNull = (text: string | undefined) => (text?.trim() ? text.trim() : null)

/** The first sheet of the file with these columns, or an error the web explains. */
export function findSheet<K extends string>(
  source: ImportSource,
  columns: readonly TransferColumn<K>[],
  required?: K,
): { sheet: string; columns: Set<K>; rows: ReadRow<K>[] } {
  for (const sheet of source.sheets) {
    const read = readTransferSheet(columns, sheet.rows, required)
    if (read) return { sheet: sheet.name, columns: new Set(read.columns), rows: read.rows }
  }
  throw new SourceError('NOT_RECOGNIZED')
}

/**
 * The files each item of this kind already has in the project, by item id, so checking the
 * same file again does not add a second copy of its pictures (v1.12.1).
 */
async function attachedFiles(
  ctx: ImportContext,
  kind: 'test_case' | 'defect',
): Promise<Map<string, AttachedFiles>> {
  const [table, owner] =
    kind === 'test_case' ? ['test_case_files', 'test_case_id'] : ['defect_files', 'defect_id']
  const rows = await select<{ owner: string; id: string; sha: string | null }>(
    ctx.pool,
    `SELECT l.${owner} AS owner, l.file_object_id AS id, f.original_sha256 AS sha
       FROM ${table} l JOIN file_objects f ON f.id = l.file_object_id
      WHERE f.project_id = ? AND f.deleted_at IS NULL`,
    [ctx.project.id],
  )
  const byItem = new Map<string, AttachedFiles>()
  for (const row of rows) {
    const key = String(row.owner)
    const files = byItem.get(key) ?? { ids: new Set<string>(), sha: new Set<string>() }
    files.ids.add(String(row.id))
    if (row.sha) files.sha.add(row.sha)
    byItem.set(key, files)
  }
  return byItem
}

/** Gives each row that changes an existing item the files that item already has. */
async function markAttached<P extends { existingId: string | null }>(
  ctx: ImportContext,
  plan: Plan<P>,
  kind: 'test_case' | 'defect',
) {
  const rows = plan.rows.filter((row) => row.payload?.existingId && row.fileCells.some(Boolean))
  if (rows.length === 0) return
  const byItem = await attachedFiles(ctx, kind)
  for (const row of rows) row.attached = byItem.get(String(row.payload?.existingId))
}

async function checkFiles<P>(ctx: ImportContext, plan: Plan<P>) {
  for (const row of plan.rows) {
    if (row.action === 'ERROR' || row.action === 'SKIP') continue
    const check = await ctx.files.check(ctx.pool, row.fileCells, row.attached)
    plan.files.linked += check.linked.length
    plan.files.inZip += check.inZip.length
    plan.files.missing += check.missing.length
    if (check.missing.length > 0) {
      row.messages.push(msg('warning', 'FILES_MISSING', String(check.missing.length)))
    }
    if (row.action === 'UNCHANGED' && check.linked.length + check.inZip.length > 0) {
      // New files for an otherwise unchanged item: it is still updated (files are added).
      row.action = 'UPDATE'
    }
  }
}

interface Lookups {
  modules: Map<string, { id: string; name: string }>
  cycles: { id: string; title: string; cycle_code: string }[]
}

async function lookups(db: Db, projectId: string): Promise<Lookups> {
  const [modules, cycles] = await Promise.all([
    select<{ id: string; module_code: string; name: string }>(
      db,
      'SELECT id, module_code, name FROM modules WHERE project_id = ?',
      [projectId],
    ),
    select<{ id: string; title: string; cycle_code: string }>(
      db,
      'SELECT id, title, cycle_code FROM test_cycles WHERE project_id = ?',
      [projectId],
    ),
  ])
  return {
    modules: new Map(
      modules.map((m) => [m.module_code.toUpperCase(), { id: String(m.id), name: m.name }]),
    ),
    cycles: cycles.map((c) => ({ ...c, id: String(c.id) })),
  }
}

/** A Fase named in a cell (its title or code), or null. */
function phaseOf(look: Lookups, text: string | undefined): string | null {
  const wanted = plain(text)
  if (!wanted) return null
  return (
    look.cycles.find((c) => plain(c.title) === wanted || plain(c.cycle_code) === wanted)?.id ?? null
  )
}

function issuesOf(error: { issues: { path: PropertyKey[] }[] }): TransferMessage[] {
  return error.issues.map((issue) => {
    const field = String(issue.path[0] ?? '')
    if (field === 'title') return msg('error', 'TITLE_REQUIRED')
    if (field === 'expected_result') return msg('error', 'EXPECTED_REQUIRED')
    return msg('error', 'INVALID', field)
  })
}

const labelOf = (code: string | null | undefined, title: string | null | undefined) =>
  [code, title].filter(Boolean).join(' · ') || '-'

// ============================================================================== scenarios

export interface ScenarioPayload {
  existingId: string | null
  create?: Record<string, unknown>
  update?: Record<string, unknown>
}

const CASE_FIELDS: [ScenarioKey, string][] = [
  ['title', 'title'],
  ['actor', 'actor_label'],
  ['preconditions', 'preconditions'],
  ['steps', 'test_steps_text'],
  ['expected', 'expected_result'],
  ['category', 'category'],
  ['requirements', 'requirement_refs'],
]

export async function planScenarios(
  ctx: ImportContext,
  options: { cycle: string; module?: string },
): Promise<Plan<ScenarioPayload>> {
  const sheet = findSheet(ctx.source, SCENARIO_COLUMNS)
  const look = await lookups(ctx.pool, ctx.project.id)
  const codes = [
    ...new Set(
      sheet.rows.map((r) => r.values.code?.trim().toUpperCase()).filter((c): c is string => !!c),
    ),
  ]
  const existing = new Map<string, Record<string, string | number | null>>()
  for (let i = 0; i < codes.length; i += 500) {
    const chunk = codes.slice(i, i + 500)
    const rows = await select<Record<string, string | number | null>>(
      ctx.pool,
      `SELECT tc.id, tc.case_code, tc.case_status, tc.title, tc.actor_label, tc.preconditions,
              tc.test_steps_text, tc.expected_result, tc.category, tc.requirement_refs,
              tc.priority_code, tc.test_type_code, m.module_code
         FROM test_cases tc LEFT JOIN modules m ON m.id = tc.module_id
        WHERE tc.project_id = ? AND tc.deleted_at IS NULL
          AND tc.case_code IN (${chunk.map(() => '?').join(', ')})`,
      [ctx.project.id, ...chunk],
    )
    for (const row of rows) existing.set(String(row.case_code).toUpperCase(), row)
  }
  const seen = new Set<string>()
  const plan: Plan<ScenarioPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }

  for (const { row, values } of sheet.rows) {
    const messages: TransferMessage[] = []
    const code = values.code?.trim().toUpperCase() || null
    const base = {
      sheet: sheet.sheet,
      row,
      label: labelOf(code, values.title),
      messages,
      fileCells: [values.doc_links, values.doc_files],
    }
    if (code && !CODE.test(code)) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'INVALID_CODE', code)] })
      continue
    }
    if (code && seen.has(code)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'DUPLICATE_IN_FILE')] })
      continue
    }
    if (code) seen.add(code)
    const before = code ? existing.get(code) : undefined

    // Feature: the cell, or the folder the import was started from.
    const moduleCode =
      (values.module_code?.trim() || (before ? '' : (options.module ?? ''))).toUpperCase() || null
    if (moduleCode && !look.modules.has(moduleCode)) {
      if (!MODULE.test(moduleCode)) {
        plan.rows.push({
          ...base,
          action: 'ERROR',
          messages: [msg('error', 'INVALID_FEATURE', moduleCode)],
        })
        continue
      }
      holdRow(plan, base, { code: moduleCode, name: values.module_name?.trim() || moduleCode })
      continue
    }

    let priority: TestCasePriority | undefined
    if (values.priority) {
      priority = (codeFromLabel('casePriority', values.priority) ??
        normalizePriority(values.priority) ??
        undefined) as TestCasePriority | undefined
      if (!priority) messages.push(msg('warning', 'UNKNOWN_PRIORITY', values.priority))
    }
    let type: TestType | undefined
    if (values.type) {
      type = (codeFromLabel('testType', values.type) ??
        normalizeTestType(values.type) ??
        undefined) as TestType | undefined
      if (!type) messages.push(msg('warning', 'UNKNOWN_TYPE', values.type))
    }
    let status: 'DRAFT' | 'READY' | undefined
    if (values.status) {
      const found = codeFromLabel('caseStatus', values.status)
      if (found === 'DRAFT' || found === 'READY') status = found
      else
        messages.push(
          msg('warning', found === 'ARCHIVED' ? 'STATUS_IGNORED' : 'UNKNOWN_STATUS', values.status),
        )
    }

    if (before) {
      if (before.case_status === 'ARCHIVED') {
        plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'ARCHIVED')] })
        continue
      }
      const update: Record<string, unknown> = {}
      for (const [key, column] of CASE_FIELDS) {
        if (!sheet.columns.has(key)) continue
        const next = blankToNull(values[key])
        if ((next ?? '') !== String(before[column] ?? '')) update[column] = next
      }
      if (moduleCode && moduleCode !== String(before.module_code ?? '').toUpperCase()) {
        update.module_code = moduleCode
      }
      if (priority && priority !== before.priority_code) update.priority_code = priority
      if (type && type !== before.test_type_code) update.test_type_code = type
      if (status && status !== before.case_status) update.case_status = status
      if (Object.keys(update).length === 0) {
        // Kept with its id: new files in the row still reach the scenario (v1.12.1).
        plan.rows.push({
          ...base,
          action: 'UNCHANGED',
          payload: { existingId: String(before.id), update: {} },
        })
        continue
      }
      const parsed = testCaseUpdateSchema.safeParse(update)
      if (!parsed.success) {
        plan.rows.push({
          ...base,
          action: 'ERROR',
          messages: [...messages, ...issuesOf(parsed.error)],
        })
        continue
      }
      plan.rows.push({
        ...base,
        action: 'UPDATE',
        payload: { existingId: String(before.id), update },
      })
      continue
    }

    let cycleId: string | null = null
    if (options.cycle === 'from_file') {
      cycleId = phaseOf(look, values.phase)
      if (values.phase && !cycleId) messages.push(msg('warning', 'PHASE_NOT_FOUND', values.phase))
    } else if (options.cycle !== 'none') cycleId = options.cycle
    if (!moduleCode) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'FEATURE_REQUIRED')] })
      continue
    }
    const create: Record<string, unknown> = {
      ...(code ? { case_code: code } : {}),
      module_code: moduleCode,
      cycle_id: cycleId,
      title: values.title?.trim() ?? '',
      actor_label: blankToNull(values.actor),
      preconditions: blankToNull(values.preconditions),
      test_steps_text: blankToNull(values.steps),
      expected_result: values.expected?.trim() ?? '',
      category: blankToNull(values.category),
      requirement_refs: blankToNull(values.requirements),
      ...(priority ? { priority_code: priority } : {}),
      ...(type ? { test_type_code: type } : {}),
      ...(status ? { case_status: status } : {}),
    }
    const parsed = testCaseCreateSchema.safeParse(create)
    if (!parsed.success) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [...messages, ...issuesOf(parsed.error)],
      })
      continue
    }
    plan.rows.push({ ...base, action: 'CREATE', payload: { existingId: null, create } })
  }
  await markAttached(ctx, plan, 'test_case')
  await checkFiles(ctx, plan)
  return plan
}

export async function applyScenario(ctx: ImportContext, row: PlannedRow<ScenarioPayload>) {
  const payload = row.payload
  if (!payload) return
  const refs = await ctx.files.resolve(ctx.pool, row.fileCells, row.attached)
  const reason = `Diimpor dari ${ctx.source.filename}`.slice(0, 500)
  await withTransaction(ctx.pool, async (conn) => {
    let id = payload.existingId
    if (payload.create) {
      id = await createCase(conn, ctx.c, testCaseCreateSchema.parse(payload.create), reason)
    } else if (payload.update && Object.keys(payload.update).length > 0 && id) {
      await applyCaseUpdate(
        conn,
        ctx.c,
        id,
        testCaseUpdateSchema.parse({ ...payload.update, change_reason: reason }),
      )
    }
    if (id && refs.length > 0) await linkFiles(conn, 'test_case', id, refs)
  })
}

// ================================================================================ results

export interface ResultPayload {
  caseId: string
  cycleId: string | null
  moduleId: string | null
  input: Record<string, unknown>
  testedAt: string | null
}

export async function planResults(
  ctx: ImportContext,
  options: { destination: 'ROUTINE' | 'NEW_UAT' },
): Promise<Plan<ResultPayload>> {
  const sheet = findSheet(ctx.source, RESULT_COLUMNS)
  const codes = [
    ...new Set(
      sheet.rows.map((r) => r.values.code?.trim().toUpperCase()).filter((c): c is string => !!c),
    ),
  ]
  const cases = new Map<
    string,
    { id: string; case_status: string; cycle_id: string | null; module_id: string | null }
  >()
  for (let i = 0; i < codes.length; i += 500) {
    const chunk = codes.slice(i, i + 500)
    const rows = await select<{
      id: string
      case_code: string
      case_status: string
      cycle_id: string | null
      module_id: string | null
    }>(
      ctx.pool,
      `SELECT id, case_code, case_status, cycle_id, module_id FROM test_cases
        WHERE project_id = ? AND deleted_at IS NULL
          AND case_code IN (${chunk.map(() => '?').join(', ')})`,
      [ctx.project.id, ...chunk],
    )
    for (const row of rows) {
      cases.set(row.case_code.toUpperCase(), {
        id: String(row.id),
        case_status: row.case_status,
        cycle_id: row.cycle_id === null ? null : String(row.cycle_id),
        module_id: row.module_id === null ? null : String(row.module_id),
      })
    }
  }
  // Attempts already recorded: the same scenario, minute, result and reporter is not added twice.
  const known = new Set<string>()
  const caseIds = [...cases.values()].map((c) => c.id)
  for (let i = 0; i < caseIds.length; i += 500) {
    const chunk = caseIds.slice(i, i + 500)
    const rows = await select<{
      test_case_id: string
      result_status: string
      at: Date | null
      reporter: string | null
    }>(
      ctx.pool,
      `SELECT trc.test_case_id, e.result_status, COALESCE(e.tested_at, e.created_at) AS at,
              COALESCE(e.reporter_name, e.legacy_tester_name, u.display_name) AS reporter
         FROM test_executions e
         JOIN test_run_cases trc ON trc.id = e.run_case_id
         LEFT JOIN users u ON u.id = e.tester_id
        WHERE trc.test_case_id IN (${chunk.map(() => '?').join(', ')})`,
      chunk,
    )
    for (const row of rows) {
      const at = row.at ? new Date(row.at).toISOString().slice(0, 16) : ''
      known.add(`${row.test_case_id}|${at}|${row.result_status}|${plain(row.reporter)}`)
    }
  }

  const plan: Plan<ResultPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }
  for (const { row, values } of sheet.rows) {
    const messages: TransferMessage[] = []
    const code = values.code?.trim().toUpperCase() || ''
    const base = {
      sheet: sheet.sheet,
      row,
      label: labelOf(code, values.result),
      messages,
      fileCells: [values.evidence_links, values.evidence_files],
    }
    const found = cases.get(code)
    if (!found) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [msg('error', 'UNKNOWN_SCENARIO', code || '-')],
      })
      continue
    }
    if (found.case_status === 'ARCHIVED') {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'ARCHIVED')] })
      continue
    }
    if (options.destination === 'NEW_UAT' && !found.cycle_id) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'NO_PHASE')] })
      continue
    }
    const status = (codeFromLabel('execution', values.result) ??
      (values.result ? normalizeResultStatus(values.result) : null)) as string | null
    if (!status || !(RECORDABLE_RESULTS as readonly string[]).includes(status)) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [
          msg('error', status ? 'NOT_RECORDABLE' : 'UNKNOWN_RESULT', values.result ?? '-'),
        ],
      })
      continue
    }
    const testedAt = parseWibTime(values.tested_at)
    if (!testedAt) messages.push(msg('warning', values.tested_at ? 'BAD_TIME' : 'TIME_MISSING'))
    let actual = blankToNull(values.actual)
    let notes = blankToNull(values.notes)
    if (status === 'FAILED' && !actual) {
      actual = notes ?? '-'
      messages.push(msg('warning', 'ACTUAL_MISSING'))
    }
    if ((status === 'BLOCKED' || status === 'SKIPPED') && !notes) {
      notes = actual ?? '-'
      messages.push(msg('warning', 'REASON_MISSING'))
    }
    const reporter = blankToNull(values.reporter)?.slice(0, 200) ?? null
    let email = blankToNull(values.reporter_email)
    if (email && !emailSchema.safeParse(email).success) {
      messages.push(msg('warning', 'INVALID_EMAIL', email))
      email = null
    }
    const key = `${found.id}|${testedAt?.slice(0, 16) ?? ''}|${status}|${plain(reporter)}`
    if (testedAt && known.has(key)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'ALREADY_THERE')] })
      continue
    }
    known.add(key)
    const input = {
      result_status: status as RecordableResult,
      actual_result: actual,
      notes,
      ...(reporter ? { reporter_name: reporter, reporter_email: email } : {}),
      browser_name: blankToNull(values.browser),
      device_name: blankToNull(values.device),
      operating_system: blankToNull(values.os),
    }
    const parsed = executionRecordSchema.safeParse(input)
    if (!parsed.success) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [...messages, ...issuesOf(parsed.error)],
      })
      continue
    }
    plan.rows.push({
      ...base,
      action: 'CREATE',
      payload: {
        caseId: found.id,
        cycleId: found.cycle_id,
        moduleId: found.module_id,
        input,
        testedAt,
      },
    })
  }
  await checkFiles(ctx, plan)
  return plan
}

/** The UATs an import of old results creates: one per Fase, finished once filled. */
export class ImportedUats {
  private readonly runs = new Map<string, { id: string; first: string; last: string }>()

  constructor(
    private readonly ctx: ImportContext,
    private readonly name: string,
  ) {}

  async runFor(conn: PoolConnection, cycleId: string, testedAt: string): Promise<string> {
    const known = this.runs.get(cycleId)
    if (known) {
      if (testedAt < known.first) known.first = testedAt
      if (testedAt > known.last) known.last = testedAt
      return known.id
    }
    const cycle = await select<{ cycle_code: string }>(
      conn,
      'SELECT cycle_code FROM test_cycles WHERE id = ? AND project_id = ?',
      [cycleId, this.ctx.project.id],
    )
    const code = await freeRunCode(
      conn,
      this.ctx.project.id,
      `IMPOR-${cycle[0]?.cycle_code ?? 'UAT'}`.slice(0, 40),
    )
    const created = await execute(
      conn,
      `INSERT INTO test_runs (project_id, cycle_id, run_kind, run_code, name, status_code, starts_at, created_by)
       VALUES (?, ?, 'UAT', ?, ?, 'ACTIVE', ?, ?)`,
      [this.ctx.project.id, cycleId, code, this.name, new Date(testedAt), this.ctx.userId],
    )
    const id = String(insertedId(created))
    this.runs.set(cycleId, { id, first: testedAt, last: testedAt })
    return id
  }

  has(cycleId: string) {
    return this.runs.has(cycleId)
  }

  /** Forget a run whose first row was rolled back. */
  drop(cycleId: string) {
    this.runs.delete(cycleId)
  }

  /** Imported results are history: the UATs end as finished. */
  async finish() {
    for (const run of this.runs.values()) {
      await execute(
        this.ctx.pool,
        "UPDATE test_runs SET status_code = 'COMPLETED', starts_at = ?, ends_at = ? WHERE id = ?",
        [new Date(run.first), new Date(run.last), run.id],
      )
    }
  }
}

export async function applyResult(
  ctx: ImportContext,
  row: PlannedRow<ResultPayload>,
  uats: ImportedUats | null,
) {
  const payload = row.payload
  if (!payload) return
  const refs = await ctx.files.resolve(ctx.pool, row.fileCells, row.attached)
  const testedAt = payload.testedAt ?? new Date().toISOString()
  // A UAT made in this row's transaction disappears with it when the row fails.
  const fresh = Boolean(uats && payload.cycleId && !uats.has(payload.cycleId))
  try {
    await withTransaction(ctx.pool, async (conn) => {
      let runCaseId: string
      if (uats && payload.cycleId) {
        const runId = await uats.runFor(conn, payload.cycleId, testedAt)
        if (payload.moduleId) {
          await execute(
            conn,
            "INSERT IGNORE INTO uat_features (run_id, module_id, state_code) VALUES (?, ?, 'OPEN')",
            [runId, payload.moduleId],
          )
        }
        const caseRow = await caseForRun(conn, ctx.project.id, payload.caseId)
        if (!caseRow) throw new AppError(404, 'NOT_FOUND', 'Not found.')
        runCaseId = (await placeInRun(conn, runId, caseRow)).run_case_id
      } else {
        runCaseId = (await ensureRoutineRunCase(conn, ctx.project.id, payload.caseId, ctx.userId))
          .run_case_id
      }
      await recordExecution(
        conn,
        ctx.c,
        ctx.project,
        runCaseId,
        executionRecordSchema.parse({
          ...payload.input,
          ...(refs.length ? { evidence: refs } : {}),
        }),
        { userId: ctx.userId, anyCase: true, testedAt },
      )
    })
  } catch (error) {
    if (fresh && uats && payload.cycleId) uats.drop(payload.cycleId)
    throw error
  }
}

// =================================================================================== bugs

export interface BugPayload {
  existingId: string | null
  from: DefectStatus | null
  moduleCode: string | null
  create?: Record<string, unknown>
  update?: Record<string, unknown>
  status?: DefectStatus
  reporterName: string | null
  reporterContact: string | null
}

const BUG_FIELDS: [BugKey, string][] = [
  ['title', 'title'],
  ['description', 'description'],
  ['steps', 'steps_to_reproduce'],
  ['expected', 'expected_behavior'],
  ['actual', 'actual_behavior'],
  ['environment', 'environment_name'],
  ['build', 'build_version'],
  ['fixed_in', 'fixed_in_version'],
]

export async function planBugs(ctx: ImportContext): Promise<Plan<BugPayload>> {
  const sheet = findSheet(ctx.source, BUG_COLUMNS, 'title')
  const look = await lookups(ctx.pool, ctx.project.id)
  const codes = [
    ...new Set(
      sheet.rows.map((r) => r.values.code?.trim().toUpperCase()).filter((c): c is string => !!c),
    ),
  ]
  const existing = new Map<string, Record<string, string | null>>()
  for (let i = 0; i < codes.length; i += 500) {
    const chunk = codes.slice(i, i + 500)
    const rows = await select<Record<string, string | null>>(
      ctx.pool,
      `SELECT d.id, d.bug_code, d.title, d.description, d.steps_to_reproduce, d.expected_behavior,
              d.actual_behavior, d.environment_name, d.build_version, d.fixed_in_version,
              d.severity_code, d.priority_code, d.status_code, m.module_code
         FROM defects d LEFT JOIN modules m ON m.id = d.module_id
        WHERE d.project_id = ? AND d.bug_code IN (${chunk.map(() => '?').join(', ')})`,
      [ctx.project.id, ...chunk],
    )
    for (const row of rows) existing.set(String(row.bug_code).toUpperCase(), row)
  }
  const seen = new Set<string>()
  const plan: Plan<BugPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }
  for (const { row, values } of sheet.rows) {
    const messages: TransferMessage[] = []
    const code = values.code?.trim().toUpperCase() || null
    const base = {
      sheet: sheet.sheet,
      row,
      label: labelOf(code, values.title),
      messages,
      fileCells: [values.evidence_links, values.evidence_files],
    }
    if (code && !CODE.test(code)) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'INVALID_CODE', code)] })
      continue
    }
    if (code && seen.has(code)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'DUPLICATE_IN_FILE')] })
      continue
    }
    if (code) seen.add(code)
    const before = code ? existing.get(code) : undefined

    let severity: DefectSeverity | undefined
    if (values.severity) {
      severity = (codeFromLabel('severity', values.severity) ??
        defaultDefectSeverity(values.severity) ??
        undefined) as DefectSeverity | undefined
      if (!severity) messages.push(msg('warning', 'UNKNOWN_SEVERITY', values.severity))
    }
    let priority: DefectPriority | undefined
    if (values.priority) {
      priority = (codeFromLabel('defectPriority', values.priority) ??
        defaultDefectPriority(values.priority) ??
        undefined) as DefectPriority | undefined
      if (!priority) messages.push(msg('warning', 'UNKNOWN_PRIORITY', values.priority))
    }
    let status: DefectStatus | undefined
    if (values.status) {
      const legacy = defaultDefectStatus(values.status)
      status = (codeFromLabel('defectStatus', values.status) ??
        (legacy && legacy !== 'SKIP' ? legacy : undefined)) as DefectStatus | undefined
      if (!status) messages.push(msg('warning', 'UNKNOWN_STATUS', values.status))
    }
    const moduleCode = values.module_code?.trim().toUpperCase() || null
    if (moduleCode && !look.modules.has(moduleCode)) {
      if (!MODULE.test(moduleCode)) {
        messages.push(msg('warning', 'INVALID_FEATURE', moduleCode))
      } else {
        holdRow(plan, base, { code: moduleCode, name: moduleCode })
        continue
      }
    }
    const usableModule = moduleCode && look.modules.has(moduleCode) ? moduleCode : null
    const reporterName = blankToNull(values.reporter)?.slice(0, 255) ?? null
    const reporterContact = blankToNull(values.reporter_contact)?.slice(0, 200) ?? null

    if (before) {
      const update: Record<string, unknown> = {}
      for (const [key, column] of BUG_FIELDS) {
        if (!sheet.columns.has(key)) continue
        const next = blankToNull(values[key])
        if ((next ?? '') !== String(before[column] ?? '')) update[column] = next
      }
      if (severity && severity !== before.severity_code) update.severity_code = severity
      if (priority && priority !== before.priority_code) update.priority_code = priority
      if (usableModule && usableModule !== (before.module_code ?? '').toUpperCase()) {
        update.module_code = usableModule
      }
      let nextStatus: DefectStatus | undefined
      const from = before.status_code as DefectStatus
      if (status && status !== from) {
        if (canTransitionDefect(from, status)) nextStatus = status
        else messages.push(msg('warning', 'STATUS_NOT_ALLOWED', `${from}>${status}`))
      }
      if (
        update.title !== undefined &&
        (typeof update.title !== 'string' || update.title.length < 3)
      ) {
        plan.rows.push({
          ...base,
          action: 'ERROR',
          messages: [...messages, msg('error', 'TITLE_REQUIRED')],
        })
        continue
      }
      const changed = Object.keys(update).length > 0 || nextStatus !== undefined
      plan.rows.push({
        ...base,
        action: changed ? 'UPDATE' : 'UNCHANGED',
        payload: {
          existingId: String(before.id),
          from,
          moduleCode: usableModule,
          update,
          ...(nextStatus ? { status: nextStatus } : {}),
          reporterName,
          reporterContact,
        },
      })
      continue
    }

    const create: Record<string, unknown> = {
      ...(code ? { bug_code: code } : {}),
      title: values.title?.trim() ?? '',
      description: blankToNull(values.description),
      steps_to_reproduce: blankToNull(values.steps),
      expected_behavior: blankToNull(values.expected),
      actual_behavior: blankToNull(values.actual),
      environment_name: blankToNull(values.environment),
      build_version: blankToNull(values.build),
      fixed_in_version: blankToNull(values.fixed_in),
      cycle_id: phaseOf(look, values.phase),
      ...(severity ? { severity_code: severity } : {}),
      ...(priority ? { priority_code: priority } : {}),
    }
    if (values.phase && !create.cycle_id)
      messages.push(msg('warning', 'PHASE_NOT_FOUND', values.phase))
    const parsed = defectRecordSchema.safeParse(create)
    if (!parsed.success) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [...messages, ...issuesOf(parsed.error)],
      })
      continue
    }
    plan.rows.push({
      ...base,
      action: 'CREATE',
      payload: {
        existingId: null,
        from: null,
        moduleCode: usableModule,
        create,
        ...(status && status !== 'OPEN' ? { status } : {}),
        reporterName,
        reporterContact,
      },
    })
  }
  await markAttached(ctx, plan, 'defect')
  await checkFiles(ctx, plan)
  return plan
}

export async function applyBug(ctx: ImportContext, row: PlannedRow<BugPayload>) {
  const payload = row.payload
  if (!payload) return
  const refs = await ctx.files.resolve(ctx.pool, row.fileCells, row.attached)
  const reason = `Diimpor dari ${ctx.source.filename}`.slice(0, 500)
  await withTransaction(ctx.pool, async (conn) => {
    let moduleId: string | undefined
    if (payload.moduleCode) {
      const rows = await select<{ id: string }>(
        conn,
        'SELECT id FROM modules WHERE project_id = ? AND module_code = ?',
        [ctx.project.id, payload.moduleCode],
      )
      moduleId = rows[0] ? String(rows[0].id) : undefined
    }
    let id = payload.existingId
    if (payload.create) {
      const body = defectRecordSchema.parse({
        ...payload.create,
        ...(moduleId ? { module_id: moduleId } : {}),
        ...(refs.length ? { evidence: refs } : {}),
      }) as DefectCreateBody
      id = await insertDefect(conn, ctx.c, ctx.project, ctx.userId, body, {
        reporterName: payload.reporterName,
        reporterContact: payload.reporterContact,
      })
      if (payload.status) {
        // An imported problem keeps the status it had, recorded as one step in its history.
        await execute(
          conn,
          `UPDATE defects
              SET status_code = ?,
                  resolved_at = CASE WHEN ? IN ('FIXED', 'READY_FOR_RETEST', 'VERIFIED', 'CLOSED') THEN UTC_TIMESTAMP(3) ELSE NULL END,
                  closed_at = CASE WHEN ? IN ('CLOSED', 'WONT_FIX') THEN UTC_TIMESTAMP(3) ELSE NULL END
            WHERE id = ?`,
          [payload.status, payload.status, payload.status, id],
        )
        await execute(
          conn,
          `INSERT INTO defect_status_history (defect_id, from_status, to_status, changed_by, change_comment)
           VALUES (?, 'OPEN', ?, ?, ?)`,
          [id, payload.status, ctx.userId, reason],
        )
      }
      return
    }
    if (!id) return
    const update = { ...(payload.update ?? {}) }
    delete update.module_code
    if (moduleId && payload.moduleCode) update.module_id = moduleId
    if (Object.keys(update).length > 0) {
      await applyDefectUpdate(conn, ctx.c, id, update as Parameters<typeof applyDefectUpdate>[3])
    }
    if (payload.status) {
      await applyDefectStatus(conn, ctx.c, id, { status_code: payload.status, comment: reason })
    }
    if (refs.length > 0) await linkFiles(conn, 'defect', id, refs)
  })
}
