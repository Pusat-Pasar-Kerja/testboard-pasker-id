import type {
  AttachedFileDto,
  EvidenceType,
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
      label: `${e.run_code} / ${e.case_code} #${e.attempt_number}`,
      path: `runs/${e.run_id}/cases/${e.run_case_id}`,
    })
  }
  for (const d of defects)
    add(d.file_id, { kind: 'DEFECT', label: d.bug_code, path: `bugs/${d.defect_id}` })
  for (const t of cases)
    add(t.file_id, { kind: 'TEST_CASE', label: t.case_code, path: `test-cases/${t.case_id}` })
  return map
}
