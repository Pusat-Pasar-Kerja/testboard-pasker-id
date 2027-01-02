import {
  defectCreateSchema,
  OPEN_DEFECT_STATUSES,
  textCloseness,
  type DefectStatus,
  type EvidenceRef,
  type SavedProblem,
  type SimilarProblem,
} from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, select, selectOne, type Db } from '../db/tx.js'
import { assertAttachable, linkFiles } from '../files/attach.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { insertDefect } from '../routes/defects-write.js'
import type { AppEnv } from '../types.js'
import { caseView } from '../workshop/service.js'

/**
 * A result that is a problem goes straight into Bug Reporting (ADR 0033), the same way from a
 * table card and from a signed-in tester: as a new problem, or as "juga mengalami" on one that
 * is already there. A result never changes the status of a problem by itself (ADR 0007).
 */

/** A problem to add a result to, or the one it was merged into. */
export interface KnownProblem {
  id: string
  bug_code: string
}

interface Reporter {
  userId: string
  /** The name typed at a table, or "Dilaporkan oleh" when it is not the account's own. */
  name: string | null
  contact: string | null
  /** The table the answer came from, for the activity log. */
  table?: string
}

export async function problemToJoin(
  db: Db,
  projectId: string,
  defectId: string,
  options: { cycleId?: string } = {},
): Promise<KnownProblem> {
  const row = await selectOne<{
    id: string
    bug_code: string
    kept_id: string | null
    kept_code: string | null
  }>(
    db,
    `SELECT d.id, d.bug_code, k.id AS kept_id, k.bug_code AS kept_code
       FROM defects d LEFT JOIN defects k ON k.id = d.duplicate_of_id
      WHERE d.id = ? AND d.project_id = ?${options.cycleId ? ' AND d.cycle_id = ?' : ''}`,
    [defectId, projectId, ...(options.cycleId ? [options.cycleId] : [])],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  // A problem that was merged lives on in the one it was merged into.
  return row.kept_id
    ? { id: String(row.kept_id), bug_code: row.kept_code ?? '' }
    : { id: String(row.id), bug_code: row.bug_code }
}

/** "Juga mengalami": one per account or table, never on a problem they reported themselves. */
export async function confirmProblem(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  problemId: string,
  input: { note: string | null; evidence: EvidenceRef[]; reporter: Reporter },
): Promise<void> {
  const { note, evidence, reporter } = input
  const own = await selectOne(conn, 'SELECT 1 FROM defects WHERE id = ? AND reported_by = ?', [
    problemId,
    reporter.userId,
  ])
  if (!own) {
    await execute(
      conn,
      `INSERT INTO defect_confirmations (defect_id, user_id, tester_name, note) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE tester_name = VALUES(tester_name),
                               note = COALESCE(VALUES(note), note)`,
      [problemId, reporter.userId, reporter.name, note],
    )
  }
  if (evidence.length > 0) {
    await assertAttachable(conn, projectId, evidence)
    await linkFiles(conn, 'defect', problemId, evidence)
  }
  await writeAudit(conn, c, {
    projectId,
    entityType: 'defect',
    entityId: problemId,
    action: 'CONFIRM',
    newValues: {
      ...(reporter.table ? { table: reporter.table } : {}),
      tester_name: reporter.name,
      note,
      evidence_file_ids: evidence.map((e) => e.file_id),
    },
  })
}

/**
 * "KHUB-014 - Melamar Lowongan": what was being tried. A second problem in the same scenario
 * also says what happened, so the list never shows two problems with one title.
 */
async function titleFor(
  conn: Db,
  projectId: string,
  scenario: { case_code: string; title: string },
  what: string | null,
): Promise<string> {
  const title = `${scenario.case_code} - ${scenario.title}`.slice(0, 500)
  const firstLine = what?.split('\n')[0]?.trim()
  if (!firstLine) return title
  const twin = await selectOne(
    conn,
    'SELECT 1 FROM defects WHERE project_id = ? AND title = ? LIMIT 1',
    [projectId, title],
  )
  if (!twin) return title
  const short = firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine
  return `${title}: ${short}`.slice(0, 500)
}

/** What was tried, and where: the scenario as frozen in the run, its feature and the run. */
async function triedIn(conn: Db, executionId: string) {
  const row = await selectOne<
    Parameters<typeof caseView>[0] & {
      module_id: string | null
      environment_name: string | null
      build_version: string | null
      browser_name: string | null
    }
  >(
    conn,
    `SELECT trc.case_snapshot_json, tc.case_code, tc.title, tc.actor_label, tc.preconditions,
            tc.test_steps_text, tc.expected_result, tc.module_id, r.environment_name,
            r.build_version, e.browser_name
       FROM test_executions e
       JOIN test_run_cases trc ON trc.id = e.run_case_id
       JOIN test_cases tc ON tc.id = trc.test_case_id
       JOIN test_runs r ON r.id = trc.test_run_id
      WHERE e.id = ?`,
    [executionId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return row
}

/** Put a result that was just recorded into Bug Reporting, in the caller's transaction. */
export async function problemFromResult(
  conn: PoolConnection,
  c: Context<AppEnv>,
  project: { id: string; code: string },
  input: {
    executionId: string
    /** Left out: the Fase of the run. */
    cycleId?: string
    what: string | null
    evidence: EvidenceRef[]
    /** The problem the tester recognised; null = a new one. */
    sameAs: KnownProblem | null
    reporter: Reporter
  },
): Promise<SavedProblem> {
  const { executionId, what, evidence, sameAs, reporter } = input
  if (sameAs) {
    await confirmProblem(conn, c, project.id, sameAs.id, { note: what, evidence, reporter })
    await execute(
      conn,
      'INSERT IGNORE INTO defect_execution_links (defect_id, execution_id) VALUES (?, ?)',
      [sameAs.id, executionId],
    )
    return { ...sameAs, created: false }
  }
  const tried = await triedIn(conn, executionId)
  const scenario = caseView(tried)
  const body = defectCreateSchema.parse({
    title: await titleFor(conn, project.id, scenario, what),
    actual_behavior: what,
    expected_behavior: scenario.expected_result,
    steps_to_reproduce: scenario.steps.map((step, i) => `${i + 1}. ${step}`).join('\n') || null,
    module_id: tried.module_id === null ? null : String(tried.module_id),
    ...(input.cycleId ? { cycle_id: input.cycleId } : {}),
    environment_name: tried.environment_name,
    build_version: tried.build_version,
    browser_name: tried.browser_name,
    execution_ids: [executionId],
    evidence,
  })
  const id = await insertDefect(conn, c, project, reporter.userId, body, {
    reporterName: reporter.name,
    reporterContact: reporter.contact,
  })
  const saved = await selectOne<{ bug_code: string }>(
    conn,
    'SELECT bug_code FROM defects WHERE id = ?',
    [id],
  )
  return { id, bug_code: saved?.bug_code ?? '', created: true }
}

/** Problems found before while testing this scenario, in any UAT of the project. */
export async function problemsOfScenario(db: Db, testCaseId: string): Promise<Set<string>> {
  const rows = await select<{ defect_id: string }>(
    db,
    `SELECT DISTINCT l.defect_id
       FROM defect_execution_links l
       JOIN test_executions e ON e.id = l.execution_id
       JOIN test_run_cases trc ON trc.id = e.run_case_id
      WHERE trc.test_case_id = ?`,
    [testCaseId],
  )
  return new Set(rows.map((row) => String(row.defect_id)))
}

/** How close a typed text must be before a problem is offered as "maybe the same". */
export const SIMILAR_FROM = 0.2
const SIMILAR_MAX = 5

/**
 * Open problems a result may belong to: those of the same scenario first, then the ones
 * described with nearly the same words. Closed ones are left out: a result added there would
 * disappear from the work list.
 */
export async function similarProblems(
  db: Db,
  projectId: string,
  testCaseId: string,
  text: string,
): Promise<SimilarProblem[]> {
  const [rows, ofScenario] = await Promise.all([
    select<{
      id: string
      bug_code: string
      title: string
      status_code: DefectStatus
      description: string | null
      actual_behavior: string | null
    }>(
      db,
      `SELECT id, bug_code, title, status_code, description, actual_behavior
         FROM defects
        WHERE project_id = ? AND duplicate_of_id IS NULL
          AND status_code IN (${OPEN_DEFECT_STATUSES.map(() => '?').join(', ')})
        ORDER BY created_at DESC, id DESC
        LIMIT 2000`,
      [projectId, ...OPEN_DEFECT_STATUSES],
    ),
    problemsOfScenario(db, testCaseId),
  ])
  return rows
    .map((row) => {
      const description = row.actual_behavior ?? row.description
      return {
        same: ofScenario.has(String(row.id)),
        score: textCloseness(text, `${row.title} ${description ?? ''}`),
        problem: {
          id: String(row.id),
          bug_code: row.bug_code,
          title: row.title,
          description,
          status_code: row.status_code,
        },
      }
    })
    .filter((item) => item.same || item.score >= SIMILAR_FROM)
    .sort((a, b) => Number(b.same) - Number(a.same) || b.score - a.score)
    .slice(0, SIMILAR_MAX)
    .map((item) => ({ ...item.problem, same_scenario: item.same }))
}
