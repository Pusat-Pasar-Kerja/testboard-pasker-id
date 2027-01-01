import { afterAll, describe, expect, it } from 'vitest'
import { execute, insertedId, select, selectOne } from '../src/db/tx.js'
import { TEST_DATABASE } from './support/global-setup.js'
import {
  addMember,
  Client,
  createHarness,
  createProject,
  createUser,
  unique,
} from './support/harness.js'

const errors: unknown[] = []
const h = createHarness({ logError: (_requestId, error) => errors.push(error) })
afterAll(() => h.pool.end())

const add = async (sql: string, params: unknown[]) => insertedId(await execute(h.pool, sql, params))
const code = (length: number) =>
  Array.from(
    { length },
    () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)],
  ).join('')

async function storedFile(projectId: string, uploadedBy: string | null = null) {
  return add(
    `INSERT INTO file_objects (project_id, bucket_name, object_key, original_filename, original_mime,
       stored_mime, original_size_bytes, uploaded_by)
     VALUES (?, 'local', ?, 'bukti.png', 'image/png', 'image/png', 10, ?)`,
    [projectId, unique('objects/k'), uploadedBy],
  )
}

/**
 * Every kind of row a project collects over the years, as the live Karirhub held them: a scenario
 * group of the first Excel import tied to its feature (the row that stopped the live deletion,
 * v1.12.2), a merged scenario, results with and without a UAT, a duplicate problem, a table card
 * with its people, a short link, Pengembangan items, an old import job and its files.
 */
async function fill(projectId: string, adminId: string) {
  const P = projectId
  const tableCard = await add(
    "INSERT INTO users (display_name, email, auth_provider) VALUES ('Meja 1', ?, 'WORKSHOP')",
    [`${unique('meja')}@meja.test`.toLowerCase()],
  )
  const phase = await add(
    "INSERT INTO test_cycles (project_id, cycle_code, title) VALUES (?, 'FASE-1', 'Fase 1')",
    [P],
  )
  const feature = await add(
    "INSERT INTO modules (project_id, module_code, name) VALUES (?, 'VERIF', 'Verifikasi Lowongan')",
    [P],
  )
  const other = await add(
    "INSERT INTO modules (project_id, module_code, name) VALUES (?, 'DAFTAR', 'Pendaftaran')",
    [P],
  )
  const group = await add(
    'INSERT INTO test_suites (project_id, module_id, name) VALUES (?, ?, ?)',
    [P, feature, 'Verifikasi Lowongan'],
  )
  await add('INSERT INTO test_suites (project_id, name) VALUES (?, ?)', [P, 'Tanpa Fitur'])
  const scenario = await add(
    `INSERT INTO test_cases (project_id, case_code, title, module_id, suite_id, cycle_id)
     VALUES (?, 'TC-1', 'Lowongan diverifikasi', ?, ?, ?)`,
    [P, feature, group, phase],
  )
  const merged = await add(
    `INSERT INTO test_cases (project_id, case_code, title, module_id, suite_id, cycle_id, merged_into_id)
     VALUES (?, 'TC-2', 'Lowongan diverifikasi lagi', ?, ?, ?, ?)`,
    [P, feature, group, phase, scenario],
  )
  const step = await add(
    "INSERT INTO test_case_steps (test_case_id, step_number, instruction) VALUES (?, 1, 'Buka daftar')",
    [scenario],
  )
  await add("INSERT INTO test_case_translations (test_case_id, locale) VALUES (?, 'en')", [
    scenario,
  ])
  await add(
    "INSERT INTO test_case_revisions (test_case_id, revision_number, snapshot_json) VALUES (?, 1, '{}')",
    [scenario],
  )
  await add('INSERT INTO test_case_files (test_case_id, file_object_id) VALUES (?, ?)', [
    scenario,
    await storedFile(P),
  ])
  const uat = await add(
    "INSERT INTO test_runs (project_id, run_code, name, cycle_id) VALUES (?, 'UAT-1', 'UAT Fase 1', ?)",
    [P, phase],
  )
  const routine = await add(
    `INSERT INTO test_runs (project_id, run_code, name, cycle_id, run_kind)
     VALUES (?, 'RUTIN-1', 'Tanpa UAT', ?, 'ROUTINE')`,
    [P, phase],
  )
  const inUat = await add('INSERT INTO test_run_cases (test_run_id, test_case_id) VALUES (?, ?)', [
    uat,
    scenario,
  ])
  const alone = await add('INSERT INTO test_run_cases (test_run_id, test_case_id) VALUES (?, ?)', [
    routine,
    merged,
  ])
  const result = await add(
    'INSERT INTO test_executions (run_case_id, attempt_number, tester_id) VALUES (?, 1, ?)',
    [inUat, tableCard],
  )
  const routineResult = await add(
    'INSERT INTO test_executions (run_case_id, attempt_number) VALUES (?, 1)',
    [alone],
  )
  await add('INSERT INTO test_execution_steps (execution_id, test_case_step_id) VALUES (?, ?)', [
    result,
    step,
  ])
  await add('INSERT INTO execution_files (execution_id, file_object_id) VALUES (?, ?)', [
    result,
    await storedFile(P, tableCard),
  ])
  const problem = await add(
    `INSERT INTO defects (project_id, bug_code, title, module_id, cycle_id, reported_by)
     VALUES (?, 'BUG-1', 'Tombol simpan tidak bekerja', ?, ?, ?)`,
    [P, feature, phase, tableCard],
  )
  const duplicate = await add(
    `INSERT INTO defects (project_id, bug_code, title, module_id, cycle_id, duplicate_of_id)
     VALUES (?, 'BUG-2', 'Tombol simpan diam saja', ?, ?, ?)`,
    [P, feature, phase, problem],
  )
  await add('INSERT INTO defect_files (defect_id, file_object_id) VALUES (?, ?)', [
    problem,
    await storedFile(P),
  ])
  await add(
    "INSERT INTO defect_comments (defect_id, body, author_id) VALUES (?, 'Sudah dicek', ?)",
    [problem, adminId],
  )
  await add('INSERT INTO defect_confirmations (defect_id, user_id) VALUES (?, ?)', [
    duplicate,
    tableCard,
  ])
  await add(
    "INSERT INTO defect_status_history (defect_id, to_status, changed_by) VALUES (?, 'NEW', ?)",
    [problem, adminId],
  )
  await add('INSERT INTO defect_execution_links (defect_id, execution_id) VALUES (?, ?)', [
    problem,
    result,
  ])
  await add('INSERT INTO defect_execution_links (defect_id, execution_id) VALUES (?, ?)', [
    duplicate,
    routineResult,
  ])
  const job = await add(
    `INSERT INTO import_jobs (project_id, original_filename, source_format, source_file_id)
     VALUES (?, 'skenario.xlsx', 'XLSX', ?)`,
    [P, await storedFile(P)],
  )
  const jobRow = await add(
    'INSERT INTO import_job_rows (import_job_id, target_test_case_id) VALUES (?, ?)',
    [job, scenario],
  )
  await add('INSERT INTO import_job_row_files (import_job_row_id, file_object_id) VALUES (?, ?)', [
    jobRow,
    await storedFile(P),
  ])
  const table = await add(
    `INSERT INTO workshop_tables (project_id, cycle_id, user_id, name, access_code, valid_until, run_id)
     VALUES (?, ?, ?, 'Meja 1', ?, NOW(3) + INTERVAL 1 DAY, ?)`,
    [P, phase, tableCard, code(6), uat],
  )
  await add('INSERT INTO workshop_table_modules (table_id, module_id) VALUES (?, ?)', [
    table,
    feature,
  ])
  const seated = await add(
    `INSERT INTO workshop_table_members (table_id, run_id, user_id, display_name)
     VALUES (?, ?, ?, 'Peserta Satu')`,
    [table, uat, adminId],
  )
  const atTable = await add(
    "INSERT INTO workshop_table_members (table_id, user_id, display_name) VALUES (?, ?, 'Peserta Dua')",
    [table, tableCard],
  )
  await add('INSERT INTO workshop_features (cycle_id, module_id) VALUES (?, ?)', [phase, feature])
  await add('INSERT INTO uat_features (run_id, module_id) VALUES (?, ?)', [uat, feature])
  await add('INSERT INTO uat_feature_people (member_id, module_id) VALUES (?, ?)', [
    seated,
    feature,
  ])
  await add('INSERT INTO uat_feature_people (member_id, module_id) VALUES (?, ?)', [atTable, other])
  await add("INSERT INTO short_links (code, kind, project_id, target_id) VALUES (?, 'UAT', ?, ?)", [
    code(8),
    P,
    uat,
  ])
  const devItem = await add(
    `INSERT INTO dev_items (project_id, item_code, title, module_id)
     VALUES (?, 'DEV-1', 'Verifikasi Lowongan', ?)`,
    [P, feature],
  )
  await add(
    "INSERT INTO dev_items (project_id, item_code, title) VALUES (?, 'DEV-2', 'Belum Ada Fitur')",
    [P],
  )
  await add('INSERT INTO dev_item_features (dev_item_id, module_id) VALUES (?, ?)', [
    devItem,
    other,
  ])
  await add(
    "INSERT INTO project_settings (project_id, setting_key, value_json) VALUES (?, 'public_fields', '{}')",
    [P],
  )
  await add(
    `INSERT INTO audit_logs (project_id, actor_id, entity_type, entity_id, action_code)
     VALUES (?, ?, 'defect', ?, 'CREATE')`,
    [P, tableCard, problem],
  )
  return { tableCard, members: [seated, atTable], job, devItem }
}

/** Rows of one project in every table that has a project column (future tables included). */
async function rowsOf(projectId: string) {
  const tables = await select<{ name: string }>(
    h.pool,
    `SELECT TABLE_NAME AS name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND COLUMN_NAME = 'project_id' ORDER BY TABLE_NAME`,
    [TEST_DATABASE],
  )
  const counts: Record<string, number> = {}
  for (const { name } of tables) {
    const row = await selectOne<{ n: number }>(
      h.pool,
      `SELECT COUNT(*) AS n FROM \`${name}\` WHERE project_id = ?`,
      [projectId],
    )
    counts[name] = Number(row?.n ?? 0)
  }
  return counts
}

describe('deleting a whole project', () => {
  it('takes every kind of row with it and leaves the other projects as they were', async () => {
    const doomed = await createProject(h.pool)
    const kept = await createProject(h.pool)
    const superAdmin = await createUser(h.pool, { name: 'Rina Pengelola', superAdmin: true })
    await addMember(h.pool, doomed.id, superAdmin.id, 'ADMIN')
    await addMember(h.pool, kept.id, superAdmin.id, 'ADMIN')
    const gone = await fill(doomed.id, superAdmin.id)
    const stays = await fill(kept.id, superAdmin.id)
    const keptBefore = await rowsOf(kept.id)

    const owner = new Client(h)
    await owner.login(superAdmin.email)
    const response = await owner.delete(`/admin/projects/${doomed.id}?code=${doomed.code}`)
    expect(errors).toEqual([])
    expect(response.status).toBe(204)

    const left = await rowsOf(doomed.id)
    expect(Object.entries(left).filter(([, n]) => n > 0)).toEqual([])
    expect(await rowsOf(kept.id)).toEqual(keptBefore)
    expect(await selectOne(h.pool, 'SELECT 1 FROM projects WHERE id = ?', [doomed.id])).toBeNull()
    // Rows without a project column: the table card and its people, the old import, Pengembangan.
    expect(await selectOne(h.pool, 'SELECT 1 FROM users WHERE id = ?', [gone.tableCard])).toBeNull()
    const members = await select(
      h.pool,
      'SELECT id FROM workshop_table_members WHERE id IN (?, ?)',
      [...gone.members],
    )
    expect(members).toEqual([])
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM uat_feature_people WHERE member_id IN (?, ?)', [
        ...gone.members,
      ]),
    ).toBeNull()
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM import_job_rows WHERE import_job_id = ?', [gone.job]),
    ).toBeNull()
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM dev_item_features WHERE dev_item_id = ?', [
        gone.devItem,
      ]),
    ).toBeNull()
    // The people who did the work keep their accounts; the other project keeps its table card.
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM users WHERE id = ?', [superAdmin.id]),
    ).not.toBeNull()
    expect(
      await selectOne(h.pool, 'SELECT 1 FROM users WHERE id = ?', [stays.tableCard]),
    ).not.toBeNull()
  })
})
