import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { rm } from 'node:fs/promises'
import { execute, select, selectOne } from '../db/tx.js'
import type { LocalStorage } from '../files/storage.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'

/**
 * Delete a whole project (ADR 0028, Super Admin): every Fase, feature, scenario, UAT, result,
 * problem and file in it. The code is typed again first. Rows go in an order the database's
 * safety rules accept (results before their scenarios, links before their files); the stored
 * files are removed from the disk once the deletion has committed (`purgeStoredFiles`).
 *
 * Every table that points at a feature, a Fase or a table card is emptied here, before the
 * project row. Left to the cascade of `DELETE FROM projects`, MariaDB would first empty the
 * feature column of a scenario group (ON DELETE SET NULL), check that group against its project,
 * find the project half deleted and refuse the whole deletion (errno 1452). The scenario groups
 * of the first Excel import did exactly that on the live Karirhub (v1.12.2).
 */
export async function removeProject(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  typedCode: string,
): Promise<{ project_code: string; name: string; objectKeys: string[] }> {
  const project = await selectOne<{ project_code: string; name: string }>(
    conn,
    'SELECT project_code, name FROM projects WHERE id = ? FOR UPDATE',
    [projectId],
  )
  if (!project) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (typedCode.trim().toUpperCase() !== project.project_code.toUpperCase()) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
      { field: 'code', message: 'Type the project code to confirm' },
    ])
  }
  const files = await select<{ object_key: string | null; thumbnail_object_key: string | null }>(
    conn,
    'SELECT object_key, thumbnail_object_key FROM file_objects WHERE project_id = ?',
    [projectId],
  )
  const groups = await select<{ user_id: string }>(
    conn,
    'SELECT DISTINCT user_id FROM workshop_tables WHERE project_id = ?',
    [projectId],
  )
  const p = [projectId]
  await execute(
    conn,
    `DELETE l FROM defect_execution_links l JOIN defects d ON d.id = l.defect_id
      WHERE d.project_id = ?`,
    p,
  )
  await execute(
    conn,
    `DELETE e FROM test_executions e
       JOIN test_run_cases rc ON rc.id = e.run_case_id
       JOIN test_runs r ON r.id = rc.test_run_id
      WHERE r.project_id = ?`,
    p,
  )
  await execute(
    conn,
    'DELETE rc FROM test_run_cases rc JOIN test_runs r ON r.id = rc.test_run_id WHERE r.project_id = ?',
    p,
  )
  await execute(conn, 'DELETE FROM defects WHERE project_id = ?', p)
  await execute(
    conn,
    'DELETE x FROM test_case_files x JOIN test_cases tc ON tc.id = x.test_case_id WHERE tc.project_id = ?',
    p,
  )
  await execute(
    conn,
    `DELETE x FROM import_job_row_files x
       JOIN import_job_rows r ON r.id = x.import_job_row_id
       JOIN import_jobs j ON j.id = r.import_job_id
      WHERE j.project_id = ?`,
    p,
  )
  await execute(conn, 'UPDATE test_cases SET merged_into_id = NULL WHERE project_id = ?', p)
  await execute(conn, 'DELETE FROM test_cases WHERE project_id = ?', p)
  await execute(conn, 'DELETE FROM test_runs WHERE project_id = ?', p)
  // The groups and their people go before the table cards' accounts they belong to.
  await execute(
    conn,
    `DELETE m FROM workshop_table_members m JOIN workshop_tables t ON t.id = m.table_id
      WHERE t.project_id = ?`,
    p,
  )
  await execute(conn, 'DELETE FROM workshop_tables WHERE project_id = ?', p)
  // Table cards are accounts of their own; they go with their groups.
  if (groups.length > 0) {
    await execute(
      conn,
      `DELETE FROM users WHERE auth_provider = 'WORKSHOP' AND id IN (${groups.map(() => '?').join(', ')})`,
      groups.map((g) => g.user_id),
    )
  }
  await execute(conn, 'DELETE FROM file_objects WHERE project_id = ?', p)
  // Scenario groups, then features and Fase, while the project row still stands (see above).
  await execute(conn, 'DELETE FROM test_suites WHERE project_id = ?', p)
  await execute(conn, 'DELETE FROM modules WHERE project_id = ?', p)
  await execute(conn, 'DELETE FROM test_cycles WHERE project_id = ?', p)
  await execute(conn, 'DELETE FROM projects WHERE id = ?', p)
  await writeAudit(conn, c, {
    projectId: null,
    entityType: 'project',
    entityId: String(projectId),
    action: 'DELETE',
    oldValues: { project_code: project.project_code, name: project.name },
  })
  return {
    project_code: project.project_code,
    name: project.name,
    objectKeys: files
      .flatMap((f) => [f.object_key, f.thumbnail_object_key])
      .filter((key): key is string => Boolean(key)),
  }
}

/** After the deletion committed: remove the stored files; one that cannot go is left for later. */
export async function purgeStoredFiles(storage: LocalStorage, keys: readonly string[]) {
  for (const key of keys) {
    try {
      await rm(storage.pathOf(key), { force: true })
    } catch {
      // Never outside the objects folder, and never fatal: the database rows are gone already.
    }
  }
}
