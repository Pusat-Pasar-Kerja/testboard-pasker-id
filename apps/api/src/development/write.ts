import type { DevPriority, DevStage, DevStatus } from '@testboard/shared'
import { execute, insertedId, isDuplicateKey, select, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'

/** The fields of an item as the forms and imports give them. */
export interface DevItemFields {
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

const COLUMN: Record<keyof DevItemFields, string> = {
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

export async function insertDevItem(
  db: Db,
  projectId: string,
  userId: string | null,
  fields: DevItemFields,
): Promise<string> {
  const keys = Object.keys(COLUMN) as (keyof DevItemFields)[]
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

export async function updateDevItem(
  db: Db,
  projectId: string,
  itemId: string,
  userId: string | null,
  changes: Partial<DevItemFields>,
): Promise<void> {
  const keys = (Object.keys(changes) as (keyof DevItemFields)[]).filter((k) => k in COLUMN)
  if (keys.length === 0) return
  try {
    await execute(
      db,
      `UPDATE dev_items SET ${keys.map((k) => `${COLUMN[k]} = ?`).join(', ')}, updated_by = ?
        WHERE id = ? AND project_id = ?`,
      [...keys.map((k) => changes[k] ?? null), userId, itemId, projectId],
    )
  } catch (error) {
    if (isDuplicateKey(error)) throw codeTaken()
    throw error
  }
}

/** Features of this project among these ids; an id of another project is refused. */
export async function checkModules(db: Db, projectId: string, moduleIds: string[]) {
  const unique = [...new Set(moduleIds)]
  if (unique.length === 0) return []
  const found = await select<{ id: string; module_code: string }>(
    db,
    `SELECT id, module_code FROM modules WHERE project_id = ? AND id IN (${unique.map(() => '?').join(', ')})`,
    [projectId, ...unique],
  )
  if (found.length !== unique.length) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
      { field: 'module_ids', message: 'Unknown feature' },
    ])
  }
  return found.map((m) => ({ id: String(m.id), module_code: m.module_code }))
}

/** The item heads exactly these features afterwards. */
export async function setDevItemModules(db: Db, itemId: string, moduleIds: string[]) {
  const unique = [...new Set(moduleIds)]
  await execute(
    db,
    unique.length > 0
      ? `DELETE FROM dev_item_features WHERE dev_item_id = ? AND module_id NOT IN (${unique.map(() => '?').join(', ')})`
      : 'DELETE FROM dev_item_features WHERE dev_item_id = ?',
    [itemId, ...unique],
  )
  for (const moduleId of unique) {
    await execute(
      db,
      'INSERT IGNORE INTO dev_item_features (dev_item_id, module_id) VALUES (?, ?)',
      [itemId, moduleId],
    )
  }
}
