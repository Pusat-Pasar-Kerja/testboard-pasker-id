import { execute, select, type Db } from '../db/tx.js'

/**
 * Photos and documents left behind by something that was deleted. A file still attached to a
 * result, a problem or a scenario stays; the rest is marked deleted at once, so it leaves the
 * Evidence Center now and the retention job removes it from the disk later (ADR 0028).
 */
export async function forgetUnusedFiles(db: Db, fileIds: readonly string[]): Promise<number> {
  const ids = [...new Set(fileIds.map(String))]
  if (ids.length === 0) return 0
  const result = await execute(
    db,
    `UPDATE file_objects f SET f.deleted_at = COALESCE(f.deleted_at, UTC_TIMESTAMP(3))
      WHERE f.id IN (${ids.map(() => '?').join(', ')})
        AND f.deleted_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM execution_files x WHERE x.file_object_id = f.id)
        AND NOT EXISTS (SELECT 1 FROM defect_files x WHERE x.file_object_id = f.id)
        AND NOT EXISTS (SELECT 1 FROM test_case_files x WHERE x.file_object_id = f.id)`,
    ids,
  )
  return Number(result.affectedRows ?? 0)
}

/** The files attached to some rows of one link table (before those rows go). */
export async function filesOf(
  db: Db,
  table: 'execution_files' | 'defect_files' | 'test_case_files',
  column: 'execution_id' | 'defect_id' | 'test_case_id',
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return []
  const rows = await select<{ file_object_id: string }>(
    db,
    `SELECT DISTINCT file_object_id FROM ${table}
      WHERE ${column} IN (${ids.map(() => '?').join(', ')})`,
    [...ids],
  )
  return rows.map((r) => String(r.file_object_id))
}
