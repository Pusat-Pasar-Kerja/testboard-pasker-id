import {
  compareDevFeatures,
  compareNewestRows,
  comparePhaseLabels,
  countResult,
  DEV_STAGES,
  emptyCounts,
  type DevFeatureDto,
  type DevPriority,
  type DevRowDto,
  type DevStage,
  type DevStatus,
  type ExecutionStatus,
  type PublicDevProjectDto,
} from '@testboard/shared'
import { iso, isoDate, select, type Db } from '../db/tx.js'

/**
 * Pengembangan (ADR 0029, ADR 0030): every Fitur of the project with the rows of the team's
 * progress workbook. A row belongs to one Fitur (dev_items.module_id); the Fitur is the very
 * one inside the Fase. QA % and UAT % are never stored from results: each scenario of the
 * Fitur counts with its latest result, without a UAT ("Tanpa UAT" runs) for QA and in a UAT
 * for UAT, every time the list is read.
 */

interface RowRecord {
  id: string
  module_id: string | null
  item_code: string
  phase_label: string | null
  title: string
  release_label: string | null
  product_owner: string | null
  priority_code: DevPriority | null
  stage_code: DevStage
  status_code: DevStatus
  progress_pct: string | number | null
  dev_pct: string | number | null
  qa_pct: string | number | null
  uat_pct: string | number | null
  target_text: string | null
  follow_up: string | null
  last_update_on: Date | string | null
  updated_at: Date
}

const ROW_COLUMNS = `id, module_id, item_code, phase_label, title, release_label, product_owner,
  priority_code, stage_code, status_code, progress_pct, dev_pct, qa_pct, uat_pct, target_text,
  follow_up, last_update_on, updated_at`

const num = (value: string | number | null) => (value === null ? null : Number(value))

/** The stored fields of one row, as compared by an import (before/after). */
export interface StoredRow {
  id: string
  module_id: string | null
  code: string
  phase_label: string | null
  /** The name the row had in the workbook last time; the Fitur's own name is shown. */
  title: string
  release_label: string | null
  product_owner: string | null
  priority: DevPriority | null
  stage: DevStage
  status: DevStatus
  progress_pct: number | null
  dev_pct: number | null
  qa_pct: number | null
  uat_pct: number | null
  target_text: string | null
  follow_up: string | null
  last_update_on: string | null
}

function stored(row: RowRecord): StoredRow {
  return {
    id: String(row.id),
    module_id: row.module_id === null ? null : String(row.module_id),
    code: row.item_code,
    phase_label: row.phase_label,
    title: row.title,
    release_label: row.release_label,
    product_owner: row.product_owner,
    priority: row.priority_code,
    stage: row.stage_code,
    status: row.status_code,
    progress_pct: num(row.progress_pct),
    dev_pct: num(row.dev_pct),
    qa_pct: num(row.qa_pct),
    uat_pct: num(row.uat_pct),
    target_text: row.target_text,
    follow_up: row.follow_up,
    last_update_on: isoDate(row.last_update_on),
  }
}

function rowDto(row: RowRecord): DevRowDto {
  const { title: _title, module_id, ...fields } = stored(row)
  return { ...fields, module_id: module_id ?? '', updated_at: iso(row.updated_at) as string }
}

/**
 * Every Fitur of the project (or one) with its progress rows, its scenarios' latest results
 * and the Fase where it has a folder, in the workbook's order.
 */
export async function listDevFeatures(
  db: Db,
  projectId: string,
  moduleId?: string,
): Promise<DevFeatureDto[]> {
  const only = moduleId ?? null
  const [modules, rows, cases, latest, folders, order] = await Promise.all([
    // With the number of scenarios of any status: a Fitur whose scenarios were all archived
    // has no folder anywhere any more.
    select<{
      id: string
      module_code: string
      name: string
      description: string | null
      dev_public: number
      every: number
    }>(
      db,
      `SELECT m.id, m.module_code, m.name, m.description, m.dev_public,
              (SELECT COUNT(*) FROM test_cases tc WHERE tc.module_id = m.id) AS every
         FROM modules m WHERE m.project_id = ? AND (? IS NULL OR m.id = ?)`,
      [projectId, only, only],
    ),
    select<RowRecord>(
      db,
      `SELECT ${ROW_COLUMNS} FROM dev_items
        WHERE project_id = ? AND module_id IS NOT NULL AND (? IS NULL OR module_id = ?)`,
      [projectId, only, only],
    ),
    select<{ id: string; module_id: string; cycle_id: string | null; cycle_title: string | null }>(
      db,
      `SELECT tc.id, tc.module_id, tc.cycle_id, c.title AS cycle_title
         FROM test_cases tc LEFT JOIN test_cycles c ON c.id = tc.cycle_id
        WHERE tc.project_id = ? AND tc.module_id IS NOT NULL AND (? IS NULL OR tc.module_id = ?)
          AND tc.deleted_at IS NULL AND tc.case_status <> 'ARCHIVED'`,
      [projectId, only, only],
    ),
    // The newest answer per scenario and kind of run: the last attempt of each run case
    // (v_run_case_latest_status), then the most recent of those across runs.
    select<{ case_id: string; run_kind: string; latest_status: ExecutionStatus }>(
      db,
      `SELECT case_id, run_kind, latest_status FROM (
          SELECT v.test_case_id AS case_id, r.run_kind, v.latest_status,
                 ROW_NUMBER() OVER (
                   PARTITION BY v.test_case_id, r.run_kind
                   ORDER BY v.last_tested_at IS NULL, v.last_tested_at DESC,
                            v.last_execution_id DESC
                 ) AS rn
            FROM v_run_case_latest_status v
            JOIN test_runs r ON r.id = v.test_run_id
            JOIN test_cases tc ON tc.id = v.test_case_id
           WHERE r.project_id = ? AND v.last_execution_id IS NOT NULL
             AND tc.module_id IS NOT NULL AND (? IS NULL OR tc.module_id = ?)
        ) newest
        WHERE rn = 1`,
      [projectId, only, only],
    ),
    select<{ module_id: string; cycle_id: string; title: string }>(
      db,
      `SELECT wf.module_id, c.id AS cycle_id, c.title
         FROM workshop_features wf JOIN test_cycles c ON c.id = wf.cycle_id
        WHERE c.project_id = ? AND (? IS NULL OR wf.module_id = ?)`,
      [projectId, only, only],
    ),
    select<{ id: string }>(
      db,
      'SELECT id FROM test_cycles WHERE project_id = ? ORDER BY starts_on IS NULL, starts_on, id',
      [projectId],
    ),
  ])
  const newest = new Map<string, ExecutionStatus>()
  for (const row of latest) {
    newest.set(`${row.case_id}:${row.run_kind === 'ROUTINE' ? 'qa' : 'uat'}`, row.latest_status)
  }
  const position = new Map(order.map((c, index) => [String(c.id), index]))
  const out: DevFeatureDto[] = []
  for (const m of modules) {
    const id = String(m.id)
    const own = cases.filter((c) => String(c.module_id) === id)
    const qa = emptyCounts()
    const uat = emptyCounts()
    for (const c of own) {
      countResult(qa, newest.get(`${c.id}:qa`) ?? 'NOT_RUN')
      countResult(uat, newest.get(`${c.id}:uat`) ?? 'NOT_RUN')
    }
    const phases = new Map<string, { id: string | null; title: string | null }>()
    for (const c of own) {
      const key = c.cycle_id === null ? 'none' : String(c.cycle_id)
      if (!phases.has(key)) {
        phases.set(key, {
          id: c.cycle_id === null ? null : String(c.cycle_id),
          title: c.cycle_title,
        })
      }
    }
    for (const f of folders.filter((row) => String(row.module_id) === id)) {
      phases.set(String(f.cycle_id), { id: String(f.cycle_id), title: f.title })
    }
    // A Fitur that is in no Fase at all is found in "Belum Masuk Fase" (as in the tree).
    if (phases.size === 0 && Number(m.every) === 0) phases.set('none', { id: null, title: null })
    out.push({
      module: {
        id,
        module_code: m.module_code,
        name: m.name,
        description: m.description,
      },
      dev_public: Number(m.dev_public) === 1,
      rows: rows
        .filter((r) => String(r.module_id) === id)
        .map(rowDto)
        .sort(compareNewestRows),
      tests: { scenarios: own.length, qa, uat },
      phases: [...phases.values()].sort(
        (a, b) =>
          (a.id === null ? Infinity : (position.get(a.id) ?? 0)) -
          (b.id === null ? Infinity : (position.get(b.id) ?? 0)),
      ),
    })
  }
  return out.sort(compareDevFeatures)
}

/** The stored fields of every row, keyed by its ID in upper case (for an import). */
export async function storedRows(db: Db, projectId: string): Promise<Map<string, StoredRow>> {
  const rows = await select<RowRecord>(
    db,
    `SELECT ${ROW_COLUMNS} FROM dev_items WHERE project_id = ?`,
    [projectId],
  )
  return new Map(rows.map((row) => [row.item_code.toUpperCase(), stored(row)]))
}

/** One row with the Fitur it belongs to, or null. */
export async function oneStoredRow(
  db: Db,
  projectId: string,
  rowId: string,
): Promise<StoredRow | null> {
  const [row] = await select<RowRecord>(
    db,
    `SELECT ${ROW_COLUMNS} FROM dev_items WHERE id = ? AND project_id = ?`,
    [rowId, projectId],
  )
  return row ? stored(row) : null
}

/**
 * Progres Pengembangan on the public home page (ADR 0030): only the Fitur an admin switched on
 * and that have a row, each with the Phase, stage and target of its newest row. Product Owner,
 * priority, follow-up notes and percentages never leave the workspace.
 */
export async function publicDevelopment(
  db: Db,
  project: { id: string; project_code: string; name: string },
): Promise<PublicDevProjectDto | null> {
  const rows = await select<{
    module_id: string
    name: string
    phase_label: string | null
    stage_code: DevStage
    target_text: string | null
    last_update_on: Date | string | null
    updated_at: Date
    item_code: string
  }>(
    db,
    `SELECT d.module_id, m.name, d.phase_label, d.stage_code, d.target_text, d.last_update_on,
            d.updated_at, d.item_code
       FROM dev_items d JOIN modules m ON m.id = d.module_id
      WHERE d.project_id = ? AND m.dev_public = 1`,
    [project.id],
  )
  const byFeature = new Map<string, typeof rows>()
  for (const row of rows) {
    const key = String(row.module_id)
    byFeature.set(key, [...(byFeature.get(key) ?? []), row])
  }
  const key = (r: (typeof rows)[number]) => ({
    last_update_on: isoDate(r.last_update_on),
    updated_at: iso(r.updated_at) as string,
    code: r.item_code,
  })
  const features = [...byFeature.values()].map((list) => {
    const newest = [...list].sort((a, b) => compareNewestRows(key(a), key(b)))[0]!
    return {
      name: newest.name,
      phase_label: newest.phase_label?.trim() || null,
      stage: newest.stage_code,
      target_text: newest.target_text,
    }
  })
  if (features.length === 0) return null
  const counts = Object.fromEntries(DEV_STAGES.map((s) => [s, 0])) as Record<DevStage, number>
  for (const f of features) counts[f.stage] += 1
  return {
    project: { code: project.project_code, name: project.name },
    counts,
    features: features.sort(
      (a, b) =>
        comparePhaseLabels(a.phase_label, b.phase_label) ||
        a.name.localeCompare(b.name, 'id', { numeric: true, sensitivity: 'base' }),
    ),
  }
}

/** Today's date in WIB (UTC+7) as YYYY-MM-DD: "Update Terakhir" of an edit in TestBoard. */
export function todayWib(now = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}
