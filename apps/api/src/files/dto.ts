import type {
  AttachedFileDto,
  EvidenceThumb,
  EvidenceType,
  EvidenceUse,
  FileDto,
  FileFailureReason,
  FileProcessingStatus,
  FileScanStatus,
  FileUsage,
} from '@testboard/shared'
import { iso, select, selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'

export interface FileRow {
  id: string
  project_id: string
  object_key: string
  thumbnail_object_key: string | null
  evidence_type: EvidenceType
  original_filename: string
  original_mime: string
  stored_mime: string
  original_size_bytes: string | number
  stored_size_bytes: string | number | null
  compression_method: string | null
  compression_note: string | null
  processing_status: FileProcessingStatus
  scan_status: FileScanStatus
  scan_engine: string | null
  failure_reason: FileFailureReason | null
  width_px: number | null
  height_px: number | null
  uploaded_by: string | null
  uploader_name: string | null
  uploaded_at: Date
  processed_at: Date | null
  deleted_at: Date | null
}

export const FILE_SELECT = `
  SELECT f.*, u.display_name AS uploader_name
    FROM file_objects f
    LEFT JOIN users u ON u.id = f.uploaded_by`

export function toFileDto(row: FileRow): FileDto {
  return {
    id: String(row.id),
    evidence_type: row.evidence_type,
    original_filename: row.original_filename,
    original_mime: row.original_mime,
    stored_mime: row.stored_mime,
    original_size_bytes: Number(row.original_size_bytes),
    stored_size_bytes: row.stored_size_bytes === null ? null : Number(row.stored_size_bytes),
    compression_method: row.compression_method,
    compression_note: row.compression_note,
    processing_status: row.processing_status,
    scan_status: row.scan_status,
    scan_engine: row.scan_engine,
    failure_reason: row.failure_reason,
    width_px: row.width_px === null ? null : Number(row.width_px),
    height_px: row.height_px === null ? null : Number(row.height_px),
    has_thumbnail: row.thumbnail_object_key !== null,
    uploaded_by: row.uploaded_by
      ? { id: String(row.uploaded_by), display_name: row.uploader_name ?? '' }
      : null,
    uploaded_at: iso(row.uploaded_at) as string,
    processed_at: iso(row.processed_at),
  }
}

const OWNERS = {
  execution: {
    table: 'execution_files',
    column: 'execution_id',
    step: 'l.step_number',
    order: 'l.sort_order, l.id',
  },
  defect: { table: 'defect_files', column: 'defect_id', step: 'NULL', order: 'l.sort_order, l.id' },
  test_case: { table: 'test_case_files', column: 'test_case_id', step: 'NULL', order: 'l.id' },
} as const

/** Attached files per owner id (one query for many owners). Deleted files are hidden. */
export async function attachedFiles(
  db: Db,
  owner: keyof typeof OWNERS,
  ownerIds: string[],
): Promise<Map<string, AttachedFileDto[]>> {
  const map = new Map<string, AttachedFileDto[]>()
  if (ownerIds.length === 0) return map
  const o = OWNERS[owner]
  const rows = await select<
    FileRow & { owner_id: string; caption: string | null; step_number: number | null }
  >(
    db,
    `SELECT f.*, u.display_name AS uploader_name, l.${o.column} AS owner_id,
            l.caption, ${o.step} AS step_number
       FROM ${o.table} l
       JOIN file_objects f ON f.id = l.file_object_id
       LEFT JOIN users u ON u.id = f.uploaded_by
      WHERE l.${o.column} IN (${ownerIds.map(() => '?').join(', ')}) AND f.deleted_at IS NULL
      ORDER BY ${o.order}`,
    ownerIds,
  )
  for (const row of rows) {
    const key = String(row.owner_id)
    const list = map.get(key) ?? []
    list.push({
      ...toFileDto(row),
      caption: row.caption,
      step_number: row.step_number === null ? null : Number(row.step_number),
    })
    map.set(key, list)
  }
  return map
}

/** A file people can open: checked, processed and not deleted (shared isFileUsable). */
const USABLE = `f.deleted_at IS NULL AND f.processing_status = 'READY' AND f.scan_status = 'CLEAN'`

const THUMB_OWNERS = {
  /** Every result of a scenario, in any UAT or without one. */
  scenario: {
    from: `test_run_cases trc
       JOIN test_executions e ON e.run_case_id = trc.id
       JOIN execution_files l ON l.execution_id = e.id`,
    column: 'trc.test_case_id',
    order: 'COALESCE(e.tested_at, e.created_at) DESC, e.id DESC, l.sort_order, l.id',
  },
  /** The results recorded in one UAT. */
  run_case: {
    from: 'test_executions e JOIN execution_files l ON l.execution_id = e.id',
    column: 'e.run_case_id',
    order: 'e.attempt_number DESC, l.sort_order, l.id',
  },
  defect: { from: 'defect_files l', column: 'l.defect_id', order: 'l.sort_order, l.id' },
} as const

/**
 * The photos and files behind the rows of a list (ADR 0034): one query for the whole page,
 * newest result first, only what can be opened, and each file once per row.
 */
export async function evidenceThumbs(
  db: Db,
  owner: keyof typeof THUMB_OWNERS,
  ownerIds: string[],
): Promise<Map<string, EvidenceThumb[]>> {
  const map = new Map<string, EvidenceThumb[]>()
  if (ownerIds.length === 0) return map
  const o = THUMB_OWNERS[owner]
  const rows = await select<{
    owner_id: string
    id: string
    evidence_type: EvidenceType
    original_filename: string
    thumbnail_object_key: string | null
    caption: string | null
  }>(
    db,
    `SELECT ${o.column} AS owner_id, f.id, f.evidence_type, f.original_filename,
            f.thumbnail_object_key, l.caption
       FROM ${o.from}
       JOIN file_objects f ON f.id = l.file_object_id
      WHERE ${o.column} IN (${ownerIds.map(() => '?').join(', ')}) AND ${USABLE}
      ORDER BY ${o.order}`,
    ownerIds,
  )
  for (const row of rows) {
    const key = String(row.owner_id)
    const list = map.get(key) ?? []
    const id = String(row.id)
    if (list.some((file) => file.id === id)) continue
    list.push({
      id,
      evidence_type: row.evidence_type,
      original_filename: row.original_filename,
      caption: row.caption,
      has_thumbnail: row.thumbnail_object_key !== null,
    })
    map.set(key, list)
  }
  return map
}

/** True for a scenario `tc` with a photo in one of its results, in a UAT or without one. */
export const HAS_RESULT_PHOTO = `EXISTS (
  SELECT 1 FROM test_run_cases trc
    JOIN test_executions e ON e.run_case_id = trc.id
    JOIN execution_files l ON l.execution_id = e.id
    JOIN file_objects f ON f.id = l.file_object_id
   WHERE trc.test_case_id = tc.id AND f.evidence_type = 'SCREENSHOT' AND ${USABLE})`

/** Photos of results per Fase and Fitur (null = no Fitur), for the Fase tree (ADR 0034). */
export async function photoCounts(
  db: Db,
  projectId: string,
): Promise<{ cycle_id: string | null; module_id: string | null; n: number }[]> {
  return select(
    db,
    `SELECT tc.cycle_id, tc.module_id, COUNT(DISTINCT f.id) AS n
       FROM execution_files l
       JOIN file_objects f ON f.id = l.file_object_id
       JOIN test_executions e ON e.id = l.execution_id
       JOIN test_run_cases trc ON trc.id = e.run_case_id
       JOIN test_cases tc ON tc.id = trc.test_case_id
      WHERE tc.project_id = ? AND tc.case_status <> 'ARCHIVED'
        AND f.evidence_type = 'SCREENSHOT' AND ${USABLE}
      GROUP BY tc.cycle_id, tc.module_id`,
    [projectId],
  )
}

/** Where a file must be used to be listed: a Fase, a Fitur, a UAT and a kind of item. */
export interface EvidencePlace {
  /** A Fase id, or 'none' for what is in no Fase yet. */
  cycle?: string | null
  /** A Fitur id, or 'none'. */
  module?: string | null
  /** A UAT id. */
  run?: string | null
  used?: EvidenceUse | null
}

/**
 * The condition on `file_objects f` for the Evidence Center's place filters, or null without
 * one. A Fase, a Fitur and a UAT are looked up in results, problems and scenarios alike, unless
 * `used` names one of them.
 */
export function evidencePlaceWhere(
  place: EvidencePlace,
): { sql: string; params: unknown[] } | null {
  const { cycle, module, run, used } = place
  if (used === 'unlinked') {
    return {
      sql: `NOT EXISTS (SELECT 1 FROM execution_files x WHERE x.file_object_id = f.id)
        AND NOT EXISTS (SELECT 1 FROM defect_files x WHERE x.file_object_id = f.id)
        AND NOT EXISTS (SELECT 1 FROM test_case_files x WHERE x.file_object_id = f.id)`,
      params: [],
    }
  }
  if (!cycle && !module && !run && !used) return null
  const params: unknown[] = []
  const parts: string[] = []
  const scope = (alias: 'tc' | 'd') => {
    let sql = ''
    for (const [column, value] of [
      ['cycle_id', cycle],
      ['module_id', module],
    ] as const) {
      if (!value) continue
      if (value === 'none') sql += ` AND ${alias}.${column} IS NULL`
      else {
        sql += ` AND ${alias}.${column} = ?`
        params.push(value)
      }
    }
    return sql
  }
  const inRun = (sql: string) => {
    if (!run) return ''
    params.push(run)
    return sql
  }
  if (!used || used === 'result') {
    parts.push(`EXISTS (SELECT 1 FROM execution_files x
        JOIN test_executions e ON e.id = x.execution_id
        JOIN test_run_cases trc ON trc.id = e.run_case_id
        JOIN test_cases tc ON tc.id = trc.test_case_id
       WHERE x.file_object_id = f.id${scope('tc')}${inRun(' AND trc.test_run_id = ?')})`)
  }
  if (!used || used === 'problem') {
    parts.push(`EXISTS (SELECT 1 FROM defect_files x JOIN defects d ON d.id = x.defect_id
       WHERE x.file_object_id = f.id${scope('d')}${inRun(` AND EXISTS (
         SELECT 1 FROM defect_execution_links k
           JOIN test_executions e ON e.id = k.execution_id
           JOIN test_run_cases trc ON trc.id = e.run_case_id
          WHERE k.defect_id = d.id AND trc.test_run_id = ?)`)})`)
  }
  if (!used || used === 'scenario') {
    parts.push(`EXISTS (SELECT 1 FROM test_case_files x JOIN test_cases tc ON tc.id = x.test_case_id
       WHERE x.file_object_id = f.id${scope('tc')}${inRun(` AND EXISTS (
         SELECT 1 FROM test_run_cases trc
          WHERE trc.test_case_id = tc.id AND trc.test_run_id = ?)`)})`)
  }
  return { sql: `(${parts.join(' OR ')})`, params }
}

/** One file of the project that is not deleted; "not found" otherwise. */
export async function loadFile(db: Db, projectId: string, fileId: string): Promise<FileRow> {
  const row = await selectOne<FileRow>(
    db,
    `${FILE_SELECT} WHERE f.id = ? AND f.project_id = ? AND f.deleted_at IS NULL`,
    [fileId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return row
}

/** Where each file is used (Evidence Center links). */
export async function usagesOf(db: Db, fileIds: string[]): Promise<Map<string, FileUsage[]>> {
  const map = new Map<string, FileUsage[]>()
  if (fileIds.length === 0) return map
  const marks = fileIds.map(() => '?').join(', ')
  const add = (id: string, usage: FileUsage) => {
    const list = map.get(String(id)) ?? []
    list.push(usage)
    map.set(String(id), list)
  }
  const [executions, defects, cases] = await Promise.all([
    select<{
      file_id: string
      run_id: string
      run_code: string
      run_case_id: string
      case_code: string
      attempt_number: number
    }>(
      db,
      `SELECT l.file_object_id AS file_id, r.id AS run_id, r.run_code, trc.id AS run_case_id,
              tc.case_code, e.attempt_number
         FROM execution_files l
         JOIN test_executions e ON e.id = l.execution_id
         JOIN test_run_cases trc ON trc.id = e.run_case_id
         JOIN test_runs r ON r.id = trc.test_run_id
         JOIN test_cases tc ON tc.id = trc.test_case_id
        WHERE l.file_object_id IN (${marks})`,
      fileIds,
    ),
    select<{ file_id: string; defect_id: string; bug_code: string }>(
      db,
      `SELECT l.file_object_id AS file_id, d.id AS defect_id, d.bug_code
         FROM defect_files l JOIN defects d ON d.id = l.defect_id
        WHERE l.file_object_id IN (${marks})`,
      fileIds,
    ),
    select<{ file_id: string; case_id: string; case_code: string }>(
      db,
      `SELECT l.file_object_id AS file_id, tc.id AS case_id, tc.case_code
         FROM test_case_files l JOIN test_cases tc ON tc.id = l.test_case_id
        WHERE l.file_object_id IN (${marks})`,
      fileIds,
    ),
  ])
  for (const e of executions) {
    add(e.file_id, {
      kind: 'EXECUTION',
      code: e.case_code,
      label: `${e.run_code} / ${e.case_code} #${e.attempt_number}`,
      path: `runs/${e.run_id}/cases/${e.run_case_id}`,
    })
  }
  for (const d of defects)
    add(d.file_id, {
      kind: 'DEFECT',
      code: d.bug_code,
      label: d.bug_code,
      path: `bugs/${d.defect_id}`,
    })
  for (const t of cases)
    add(t.file_id, {
      kind: 'TEST_CASE',
      code: t.case_code,
      label: t.case_code,
      path: `test-cases/${t.case_id}`,
    })
  return map
}
