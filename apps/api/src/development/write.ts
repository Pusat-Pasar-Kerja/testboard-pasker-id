import { featureNameKey, type DevPriority, type DevStage, type DevStatus } from '@testboard/shared'
import { execute, insertedId, isDuplicateKey, select, selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'
import { oneStoredRow, type StoredRow } from './service.js'

/** What an audit entry keeps of a row: its fields and the code of its Fitur. */
export function auditOf(row: StoredRow, moduleCode: string) {
  return {
    feature: moduleCode,
    code: row.code,
    phase_label: row.phase_label,
    release_label: row.release_label,
    product_owner: row.product_owner,
    priority: row.priority,
    stage: row.stage,
    status: row.status,
    progress_pct: row.progress_pct,
    dev_pct: row.dev_pct,
    qa_pct: row.qa_pct,
    uat_pct: row.uat_pct,
    target_text: row.target_text,
    follow_up: row.follow_up,
    last_update_on: row.last_update_on,
  }
}

/** One progress row of the project, locked for a change; "not found" otherwise. */
export async function lockedRow(db: Db, projectId: string, rowId: string): Promise<StoredRow> {
  const locked = await selectOne(
    db,
    'SELECT id FROM dev_items WHERE id = ? AND project_id = ? FOR UPDATE',
    [rowId, projectId],
  )
  const row = locked ? await oneStoredRow(db, projectId, rowId) : null
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return row
}

/** The code of a Fitur, or '' for a row without one. */
export async function featureCode(db: Db, moduleId: string | null): Promise<string> {
  if (!moduleId) return ''
  const found = await selectOne<{ module_code: string }>(
    db,
    'SELECT module_code FROM modules WHERE id = ?',
    [moduleId],
  )
  return found?.module_code ?? ''
}

/** The fields of a progress row as the forms and imports give them. */
export interface DevRowFields {
  module_id: string
  code: string
  phase_label: string | null
  /** The name in the workbook; a row made in TestBoard takes its Fitur's name. */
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

const COLUMN: Record<keyof DevRowFields, string> = {
  module_id: 'module_id',
  code: 'item_code',
  phase_label: 'phase_label',
  title: 'title',
  release_label: 'release_label',
  product_owner: 'product_owner',
  priority: 'priority_code',
  stage: 'stage_code',
  status: 'status_code',
  progress_pct: 'progress_pct',
  dev_pct: 'dev_pct',
  qa_pct: 'qa_pct',
  uat_pct: 'uat_pct',
  target_text: 'target_text',
  follow_up: 'follow_up',
  last_update_on: 'last_update_on',
}

const codeTaken = () =>
  new AppError(409, 'CONFLICT', 'This ID is already used in this project.', [
    { field: 'code', message: 'Already used' },
  ])

export async function insertDevRow(
  db: Db,
  projectId: string,
  userId: string | null,
  fields: DevRowFields,
): Promise<string> {
  const keys = Object.keys(COLUMN) as (keyof DevRowFields)[]
  try {
    const result = await execute(
      db,
      `INSERT INTO dev_items (project_id, ${keys.map((k) => COLUMN[k]).join(', ')}, created_by, updated_by)
       VALUES (?, ${keys.map(() => '?').join(', ')}, ?, ?)`,
      [projectId, ...keys.map((k) => fields[k]), userId, userId],
    )
    return insertedId(result)
  } catch (error) {
    if (isDuplicateKey(error)) throw codeTaken()
    throw error
  }
}

export async function updateDevRow(
  db: Db,
  projectId: string,
  rowId: string,
  userId: string | null,
  changes: Partial<DevRowFields>,
): Promise<void> {
  const keys = (Object.keys(changes) as (keyof DevRowFields)[]).filter((k) => k in COLUMN)
  if (keys.length === 0) return
  try {
    await execute(
      db,
      `UPDATE dev_items SET ${keys.map((k) => `${COLUMN[k]} = ?`).join(', ')}, updated_by = ?
        WHERE id = ? AND project_id = ?`,
      [...keys.map((k) => changes[k] ?? null), userId, rowId, projectId],
    )
  } catch (error) {
    if (isDuplicateKey(error)) throw codeTaken()
    throw error
  }
}

/** A Fitur of this project, or a 422 naming the field. */
export async function checkFeature(
  db: Db,
  projectId: string,
  moduleId: string,
): Promise<{ id: string; module_code: string; name: string }> {
  const [found] = await select<{ id: string; module_code: string; name: string }>(
    db,
    'SELECT id, module_code, name FROM modules WHERE id = ? AND project_id = ?',
    [moduleId, projectId],
  )
  if (!found) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
      { field: 'module_id', message: 'Unknown feature' },
    ])
  }
  return { id: String(found.id), module_code: found.module_code, name: found.name }
}

/** The Fitur of the project by code (upper case) and by name key (featureNameKey). */
export async function featureLookup(db: Db, projectId: string) {
  const rows = await select<{ id: string; module_code: string; name: string }>(
    db,
    'SELECT id, module_code, name FROM modules WHERE project_id = ? ORDER BY id',
    [projectId],
  )
  const byCode = new Map<string, { id: string; module_code: string; name: string }>()
  const byName = new Map<string, { id: string; module_code: string; name: string }>()
  for (const row of rows) {
    const feature = { id: String(row.id), module_code: row.module_code, name: row.name }
    byCode.set(row.module_code.toUpperCase(), feature)
    // The oldest Fitur wins when two share a name (as migration 0023 does).
    if (!byName.has(featureNameKey(row.name))) byName.set(featureNameKey(row.name), feature)
  }
  return { byCode, byName }
}

/**
 * Records new Fitur in Pengembangan ("Tambah Fitur", "Catat di Pengembangan"). A code or a name
 * already used in the project is refused for all of them, so nothing is half saved.
 */
export async function recordFeatures(
  db: Db,
  projectId: string,
  features: readonly { module_code: string; name: string; description?: string | null }[],
): Promise<string[]> {
  const { byCode, byName } = await featureLookup(db, projectId)
  const codes = new Set<string>()
  const names = new Set<string>()
  const details: { field: string; message: string }[] = []
  features.forEach((f, index) => {
    const code = f.module_code.toUpperCase()
    const name = featureNameKey(f.name)
    if (byCode.has(code) || codes.has(code)) {
      details.push({ field: `features.${index}.module_code`, message: 'Already used' })
    }
    const sameName = byName.get(name)
    if (sameName || names.has(name)) {
      details.push({
        field: `features.${index}.name`,
        message: sameName ? `Already recorded as ${sameName.module_code}` : 'Already used',
      })
    }
    codes.add(code)
    names.add(name)
  })
  if (details.length > 0) {
    throw new AppError(
      409,
      'CONFLICT',
      'This feature is already recorded in this project.',
      details,
    )
  }
  const ids: string[] = []
  for (const f of features) {
    try {
      const result = await execute(
        db,
        'INSERT INTO modules (project_id, module_code, name, description) VALUES (?, ?, ?, ?)',
        [projectId, f.module_code.toUpperCase(), f.name.trim(), f.description ?? null],
      )
      ids.push(insertedId(result))
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new AppError(409, 'CONFLICT', 'This feature is already recorded in this project.', [
          { field: 'module_code', message: 'Already used' },
        ])
      }
      throw error
    }
  }
  return ids
}

/** A code for a new Fitur that is still free: the wanted one, else with -2, -3, … */
export function freeFeatureCode(wanted: string, taken: ReadonlySet<string>): string {
  const base = wanted.toUpperCase().slice(0, 36)
  if (!taken.has(base)) return base
  for (let n = 2; ; n += 1) {
    const next = `${base}-${n}`
    if (!taken.has(next)) return next
  }
}
