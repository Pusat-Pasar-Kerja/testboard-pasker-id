import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execute, selectOne } from '../src/db/tx.js'
import { addMember, Client, createHarness, createProject, createUser } from './support/harness.js'

/**
 * Migration 0024: texts imported before v1.15.2 hold codes such as "&#8220;" where a quotation
 * mark belongs. Only those codes change; dates, versions and every other word stay.
 */
const h = createHarness()
afterAll(() => h.pool.end())

const here = dirname(fileURLToPath(import.meta.url))
const statements = readFileSync(
  join(here, '../../../database/migrations/0024_character_codes.sql'),
  'utf8',
)
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')
  // A statement ends with ";" at the end of a line; the codes themselves hold one too.
  .split(/;\s*(?:\n|$)/)
  .map((statement) => statement.trim())
  .filter(Boolean)
const runMigration = async () => {
  for (const statement of statements) await h.pool.query(statement)
}

const CODED = 'Klik &#8220;Lapor&#8221; pada 30&#8211;31 Juli &amp; &#160; &#8220'
const CLEAN = 'Klik “Lapor” pada 30–31 Juli &amp; &#160; &#8220'
const OLD = '2026-08-01 02:03:04.000'
let project: { id: string; code: string }
let lead: Client
let caseId: string
let defectId: string
const P = () => `/projects/${project.code}`

beforeAll(async () => {
  project = await createProject(h.pool)
  const user = await createUser(h.pool, { name: 'Pengelola' })
  await addMember(h.pool, project.id, user.id, 'QA_LEAD')
  lead = new Client(h)
  await lead.login(user.email)
  const fase = (
    await lead.post(`${P()}/cycles`, { cycle_code: 'F1', title: 'Fase 1', status_code: 'ACTIVE' })
  ).json.id
  const module = (await lead.post(`${P()}/modules`, { module_code: 'LOKER', name: 'Loker' })).json
    .id
  const saved = await lead.post(`${P()}/test-cases`, {
    module_code: 'LOKER',
    cycle_id: fase,
    title: 'Judul',
    test_steps_text: 'Langkah',
    expected_result: 'Hasil',
    case_status: 'READY',
  })
  caseId = saved.json.id
  const uat = await lead.post(`${P()}/uats`, { cycle_id: fase, name: 'UAT', module_ids: [module] })
  expect(uat.status).toBe(201)
  const defect = await lead.post(`${P()}/defects`, {
    title: 'Masalah',
    description: 'Keterangan',
    evidence: [await lead.proof(project.code)],
  })
  expect(defect.status).toBe(201)
  defectId = defect.json.id
  // As the old reader left them.
  await execute(
    h.pool,
    `UPDATE test_cases SET title = ?, category = ?, preconditions = ?, test_steps_text = ?,
            expected_result = ?, updated_at = ? WHERE id = ?`,
    [CODED, 'Layer 1&#8211;2', CODED, `1. ${CODED}\n2. Simpan`, CODED, OLD, caseId],
  )
  for (const [table, column] of [
    ['test_case_revisions', 'snapshot_json'],
    ['test_run_cases', 'case_snapshot_json'],
  ])
    await execute(
      h.pool,
      `UPDATE ${table} SET ${column} = JSON_SET(${column}, '$.title', ?) WHERE test_case_id = ?`,
      [CODED, caseId],
    )
  await execute(h.pool, 'UPDATE defects SET description = ?, updated_at = ? WHERE id = ?', [
    CODED,
    OLD,
    defectId,
  ])
})

const stored = async () => ({
  scenario: await selectOne<Record<string, unknown>>(
    h.pool,
    `SELECT title, category, preconditions, test_steps_text, expected_result, current_version,
            CAST(updated_at AS CHAR) AS updated_at FROM test_cases WHERE id = ?`,
    [caseId],
  ),
  revision: await selectOne<Record<string, unknown>>(
    h.pool,
    `SELECT JSON_VALID(snapshot_json) AS valid, JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.title')) AS title
       FROM test_case_revisions WHERE test_case_id = ?`,
    [caseId],
  ),
  inUat: await selectOne<Record<string, unknown>>(
    h.pool,
    `SELECT JSON_VALID(case_snapshot_json) AS valid,
            JSON_UNQUOTE(JSON_EXTRACT(case_snapshot_json, '$.title')) AS title
       FROM test_run_cases WHERE test_case_id = ?`,
    [caseId],
  ),
  problem: await selectOne<Record<string, unknown>>(
    h.pool,
    `SELECT title, description, CAST(updated_at AS CHAR) AS updated_at FROM defects WHERE id = ?`,
    [defectId],
  ),
})

describe('migration 0024: character codes in imported texts', () => {
  it('turns the codes into their marks, keeps everything else, and can run again', async () => {
    const before = await stored()
    expect(before.scenario?.title).toBe(CODED)
    await runMigration()
    const after = await stored()
    expect(after.scenario).toEqual({
      title: CLEAN,
      category: 'Layer 1–2',
      preconditions: CLEAN,
      test_steps_text: `1. ${CLEAN}\n2. Simpan`,
      expected_result: CLEAN,
      current_version: before.scenario?.current_version,
      updated_at: before.scenario?.updated_at,
    })
    expect(after.revision).toEqual({ valid: 1, title: CLEAN })
    expect(after.inUat).toEqual({ valid: 1, title: CLEAN })
    expect(after.problem).toEqual({
      title: 'Masalah',
      description: CLEAN,
      updated_at: before.problem?.updated_at,
    })
    expect(String(after.scenario?.updated_at)).toContain('2026-08-01')

    await runMigration()
    expect(await stored()).toEqual(after)
  })
})
