import type { ImportJobStatus } from '@testboard/shared'
import { execute, selectOne, type Db } from '../db/tx.js'
import { AppError } from '../lib/errors.js'

/** Statuses of an import that was never applied, so it can still be thrown away. */
const REMOVABLE: readonly ImportJobStatus[] = ['UPLOADED', 'PREVIEW', 'FAILED']

/**
 * Delete one import that was not applied, with its rows; an applied one is kept as history
 * (409). Only the database: the caller removes the staged upload from the disk once this is
 * committed, never inside a transaction that may still roll back.
 */
export async function removeImportJob(
  db: Db,
  projectId: string,
  jobId: string,
): Promise<{ jobId: string }> {
  const job = await selectOne<{ id: string; status_code: ImportJobStatus }>(
    db,
    'SELECT id, status_code FROM import_jobs WHERE id = ? AND project_id = ?',
    [jobId, projectId],
  )
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (!REMOVABLE.includes(job.status_code)) {
    throw new AppError(409, 'CONFLICT', 'An applied import is kept as history.')
  }
  await execute(db, 'DELETE FROM import_jobs WHERE id = ?', [job.id])
  return { jobId: String(job.id) }
}
