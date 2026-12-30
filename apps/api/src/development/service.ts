import {
  compareDevItems,
  countResult,
  emptyCounts,
  sumDevTests,
  type DevItemDto,
  type DevItemFeatureDto,
  type DevPriority,
  type DevStage,
  type DevStatus,
  type ExecutionStatus,
} from '@testboard/shared'
import { iso, isoDate, select, type Db } from '../db/tx.js'

/**
 * Pengembangan (ADR 0029): the rows of the team's progress workbook with their linked
 * features. QA % and UAT % are never stored from results: each scenario of a linked feature
 * counts with its latest result, without a UAT ("Tanpa UAT" runs) for QA and in a UAT for
 * UAT, every time the list is read.
 */

interface ItemRow {
  id: string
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

const ITEM_COLUMNS = `id, item_code, phase_label, title, release_label, product_owner, priority_code,
  stage_code, status_code, progress_pct, dev_pct, qa_pct, uat_pct, target_text, follow_up,
  last_update_on, updated_at`

const num = (value: string | number | null) => (value === null ? null : Number(value))
const marks = (values: readonly unknown[]) => values.map(() => '?').join(', ')

/** The stored fields of one item, as compared by an import (before/after). */
export interface StoredItem {
  id: string
  code: string
  phase_label: string | null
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

function stored(row: ItemRow): StoredItem {
  return {
    id: String(row.id),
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

/** Every item of the project (or one), with its features and their latest results. */
export async function listDevItems(
  db: Db,
  projectId: string,
  itemId?: string,
): Promise<DevItemDto[]> {
  const rows = await select<ItemRow>(
    db,
    `SELECT ${ITEM_COLUMNS} FROM dev_items
      WHERE project_id = ? AND (? IS NULL OR id = ?)`,
    [projectId, itemId ?? null, itemId ?? null],
  )
  if (rows.length === 0) return []
  const ids = rows.map((r) => String(r.id))
  const links = await select<{
    dev_item_id: string
    module_id: string
    module_code: string
    name: string
  }>(
    db,
    `SELECT f.dev_item_id, m.id AS module_id, m.module_code, m.name
       FROM dev_item_features f JOIN modules m ON m.id = f.module_id
      WHERE f.dev_item_id IN (${marks(ids)}) AND m.project_id = ?
      ORDER BY m.name, m.module_code`,
    [...ids, projectId],
  )
  const features = await featureStats(db, projectId, [
    ...new Set(links.map((l) => String(l.module_id))),
  ])
  return rows
    .map((row) => {
      const own = links
        .filter((l) => String(l.dev_item_id) === String(row.id))
        .map((l) => features.get(String(l.module_id)))
        .filter((f): f is DevItemFeatureDto => Boolean(f))
      const item = stored(row)
      return {
        ...item,
        features: own,
        tests: sumDevTests(own),
        updated_at: iso(row.updated_at) as string,
      }
    })
    .sort(compareDevItems)
}

/** Scenarios, latest results and Fase folders of these features. */
async function featureStats(
  db: Db,
  projectId: string,
  moduleIds: string[],
): Promise<Map<string, DevItemFeatureDto>> {
  const out = new Map<string, DevItemFeatureDto>()
  if (moduleIds.length === 0) return out
  const [modules, cases, latest, folders] = await Promise.all([
    // With the number of scenarios of any status: a feature whose scenarios were all
    // archived has no folder anywhere any more.
    select<{ id: string; module_code: string; name: string; every: number }>(
      db,
      `SELECT m.id, m.module_code, m.name,
              (SELECT COUNT(*) FROM test_cases tc WHERE tc.module_id = m.id) AS every
         FROM modules m WHERE m.project_id = ? AND m.id IN (${marks(moduleIds)})`,
      [projectId, ...moduleIds],
    ),
    select<{ id: string; module_id: string; cycle_id: string | null; cycle_title: string | null }>(
      db,
      `SELECT tc.id, tc.module_id, tc.cycle_id, c.title AS cycle_title
         FROM test_cases tc LEFT JOIN test_cycles c ON c.id = tc.cycle_id
        WHERE tc.project_id = ? AND tc.module_id IN (${marks(moduleIds)})
          AND tc.deleted_at IS NULL AND tc.case_status <> 'ARCHIVED'`,
      [projectId, ...moduleIds],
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
             AND tc.module_id IN (${marks(moduleIds)})
        ) newest
        WHERE rn = 1`,
      [projectId, ...moduleIds],
    ),
    select<{ module_id: string; cycle_id: string; title: string }>(
      db,
      `SELECT wf.module_id, c.id AS cycle_id, c.title
         FROM workshop_features wf JOIN test_cycles c ON c.id = wf.cycle_id
        WHERE c.project_id = ? AND wf.module_id IN (${marks(moduleIds)})`,
      [projectId, ...moduleIds],
    ),
  ])
  const newest = new Map<string, ExecutionStatus>()
  for (const row of latest) {
    newest.set(`${row.case_id}:${row.run_kind === 'ROUTINE' ? 'qa' : 'uat'}`, row.latest_status)
  }
  const order = await select<{ id: string }>(
    db,
    'SELECT id FROM test_cycles WHERE project_id = ? ORDER BY starts_on IS NULL, starts_on, id',
    [projectId],
  )
  const position = new Map(order.map((c, index) => [String(c.id), index]))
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
    // A feature that is in no Fase at all is found in "Belum masuk fase" (as in the tree).
    if (phases.size === 0 && Number(m.every) === 0) phases.set('none', { id: null, title: null })
    out.set(id, {
      module: { id, module_code: m.module_code, name: m.name },
      scenarios: own.length,
      qa,
      uat,
      phases: [...phases.values()].sort(
        (a, b) =>
          (a.id === null ? Infinity : (position.get(a.id) ?? 0)) -
          (b.id === null ? Infinity : (position.get(b.id) ?? 0)),
      ),
    })
  }
  return out
}

/** The stored fields of every item, keyed by code (for an import). */
export async function storedItems(db: Db, projectId: string): Promise<Map<string, StoredItem>> {
  const rows = await select<ItemRow>(
    db,
    `SELECT ${ITEM_COLUMNS} FROM dev_items WHERE project_id = ?`,
    [projectId],
  )
  return new Map(rows.map((row) => [row.item_code.toUpperCase(), stored(row)]))
}

/** Linked module ids per item id. */
export async function linkedModules(db: Db, projectId: string): Promise<Map<string, string[]>> {
  const rows = await select<{ dev_item_id: string; module_id: string }>(
    db,
    `SELECT f.dev_item_id, f.module_id FROM dev_item_features f
       JOIN dev_items d ON d.id = f.dev_item_id
      WHERE d.project_id = ?`,
    [projectId],
  )
  const out = new Map<string, string[]>()
  for (const row of rows) {
    const key = String(row.dev_item_id)
    out.set(key, [...(out.get(key) ?? []), String(row.module_id)])
  }
  return out
}

/** Today's date in WIB (UTC+7) as YYYY-MM-DD: "Update Terakhir" of an edit in TestBoard. */
export function todayWib(now = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}
