import type { Locale, RoutineRunCase, TestCasePriority, TestType } from '@testboard/shared'
import { execute, insertedId, select, selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'
import { snapshotOf } from '../routes/runs-write.js'

/**
 * Results recorded without a UAT (ADR 0021) live in one ROUTINE run per Fase, so the
 * scenario history, reports and evidence keep a single place for every result.
 */

export interface RoutineCaseRow {
  id: string
  cycle_id: string | null
  cycle_code: string | null
  case_code: string
  title: string
  module_code: string | null
  category: string | null
  priority_code: TestCasePriority
  test_type_code: TestType
  actor_label: string | null
  preconditions: string | null
  test_steps_text: string | null
  expected_result: string | null
  source_locale: Locale
  case_status: string
  current_version: number
}

/** A run code nobody uses yet in this project: RUTIN-SIKLUS-1, then RUTIN-SIKLUS-1-2, ... */
export async function freeRunCode(db: Db, projectId: string, base: string): Promise<string> {
  const taken = new Set(
    (
      await select<{ run_code: string }>(
        db,
        'SELECT run_code FROM test_runs WHERE project_id = ? AND run_code LIKE ?',
        [projectId, `${base}%`],
      )
    ).map((r) => r.run_code),
  )
  if (!taken.has(base)) return base
  for (let n = 2; ; n += 1) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
}

/**
 * Put a scenario in its Fase's routine run, creating the run on first use, and return where
 * to record the result. Outside an event no version needs freezing, so the copy is brought
 * to the scenario's latest version first.
 */
export async function ensureRoutineRunCase(
  conn: Db,
  projectId: string,
  caseId: string,
  userId: string | null,
): Promise<RoutineRunCase> {
  const row = await selectOne<RoutineCaseRow>(
    conn,
    `SELECT tc.id, tc.cycle_id, c.cycle_code, tc.case_code, tc.title, m.module_code, tc.category,
            tc.priority_code, tc.test_type_code, tc.actor_label, tc.preconditions,
            tc.test_steps_text, tc.expected_result, tc.source_locale, tc.case_status,
            tc.current_version
       FROM test_cases tc
       LEFT JOIN modules m ON m.id = tc.module_id
       LEFT JOIN test_cycles c ON c.id = tc.cycle_id
      WHERE tc.id = ? AND tc.project_id = ?
      FOR UPDATE`,
    [caseId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (row.case_status === 'ARCHIVED') {
    throw new AppError(409, 'CONFLICT', 'An archived scenario cannot be tested.')
  }

  const runId = await routineRunFor(conn, projectId, row.cycle_id, row.cycle_code, userId)
  return placeInRun(conn, runId, row)
}

/** The "Tanpa UAT" run of a Fase (or of scenarios without a Fase), made on first use. */
export async function routineRunFor(
  conn: Db,
  projectId: string,
  cycleId: string | null,
  cycleCode: string | null,
  userId: string | null,
): Promise<string> {
  const run = await selectOne<{ id: string }>(
    conn,
    `SELECT id FROM test_runs
      WHERE project_id = ? AND run_kind = 'ROUTINE' AND cycle_id <=> ?
      ORDER BY id LIMIT 1 FOR UPDATE`,
    [projectId, cycleId],
  )
  if (run) return String(run.id)
  const code = await freeRunCode(conn, projectId, cycleCode ? `RUTIN-${cycleCode}` : 'RUTIN')
  const created = await execute(
    conn,
    `INSERT INTO test_runs (project_id, cycle_id, run_kind, run_code, name, status_code, starts_at, created_by)
     VALUES (?, ?, 'ROUTINE', ?, 'Tanpa UAT', 'ACTIVE', UTC_TIMESTAMP(3), ?)`,
    [projectId, cycleId, code, userId],
  )
  return String(insertedId(created))
}

/** The scenario as a run needs it (for its frozen copy), or null when it is not in the project. */
export async function caseForRun(
  conn: Db,
  projectId: string,
  caseId: string,
): Promise<RoutineCaseRow | null> {
  return selectOne<RoutineCaseRow>(
    conn,
    `SELECT tc.id, tc.cycle_id, c.cycle_code, tc.case_code, tc.title, m.module_code, tc.category,
            tc.priority_code, tc.test_type_code, tc.actor_label, tc.preconditions,
            tc.test_steps_text, tc.expected_result, tc.source_locale, tc.case_status,
            tc.current_version
       FROM test_cases tc
       LEFT JOIN modules m ON m.id = tc.module_id
       LEFT JOIN test_cycles c ON c.id = tc.cycle_id
      WHERE tc.id = ? AND tc.project_id = ?`,
    [caseId, projectId],
  )
}

/**
 * Put a scenario in a run with a copy of its current version (or bring an older copy up to
 * date) and return where to record its result.
 */
export async function placeInRun(
  conn: Db,
  runId: string,
  row: RoutineCaseRow,
): Promise<RoutineRunCase> {
  const snapshot = JSON.stringify(snapshotOf(row))
  const existing = await selectOne<{ id: string; case_version: number }>(
    conn,
    'SELECT id, case_version FROM test_run_cases WHERE test_run_id = ? AND test_case_id = ? FOR UPDATE',
    [runId, row.id],
  )
  if (existing) {
    if (Number(existing.case_version) !== Number(row.current_version)) {
      await execute(
        conn,
        'UPDATE test_run_cases SET case_version = ?, case_snapshot_json = ? WHERE id = ?',
        [row.current_version, snapshot, existing.id],
      )
    }
    return { run_id: runId, run_case_id: String(existing.id) }
  }
  const last = await selectOne<{ m: number | null }>(
    conn,
    'SELECT MAX(sort_order) AS m FROM test_run_cases WHERE test_run_id = ?',
    [runId],
  )
  const added = await execute(
    conn,
    `INSERT INTO test_run_cases (test_run_id, test_case_id, assigned_to, case_version, case_snapshot_json, sort_order)
     VALUES (?, ?, NULL, ?, ?, ?)`,
    [runId, row.id, row.current_version, snapshot, Number(last?.m ?? 0) + 1],
  )
  return { run_id: runId, run_case_id: String(insertedId(added)) }
}
