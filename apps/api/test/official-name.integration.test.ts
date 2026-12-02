import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Pool, RowDataPacket } from 'mysql2/promise'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createPool } from '../src/db/pool.js'
import { testConfig } from './support/harness.js'

const config = testConfig()
const here = dirname(fileURLToPath(import.meta.url))
const migration = readFileSync(
  join(here, '../../../database/migrations/0017_official_name.sql'),
  'utf8',
)

/** The migration's statements, without the comment header. */
const statements = migration
  .split('\n')
  .filter((line) => !line.trim().startsWith('--'))
  .join('\n')
  .split(';')
  .map((statement) => statement.trim())
  .filter(Boolean)

let pool: Pool

async function runMigration() {
  for (const statement of statements) await pool.query(statement)
}

async function storedName(): Promise<string | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT JSON_UNQUOTE(value_json) AS name FROM system_settings WHERE setting_key = 'site.name'`,
  )
  return rows[0]?.name as string | undefined
}

async function renameEntries(): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM audit_logs
      WHERE entity_type = 'system_setting'
        AND JSON_UNQUOTE(JSON_EXTRACT(new_values_json, '$."site.name"')) = 'TestBoard Pasker ID'`,
  )
  return Number(rows[0]?.n ?? 0)
}

beforeAll(() => {
  pool = createPool(config.db!)
})
afterAll(async () => {
  // Back to the default, which other test files expect.
  await pool.query(`DELETE FROM system_settings WHERE setting_key = 'site.name'`)
  await pool.end()
})

describe('migration 0017: the official name "TestBoard Pasker ID"', () => {
  it('renames a stored site name that still has the old value, logs it once, and can run again', async () => {
    await pool.query(
      `INSERT INTO system_settings (setting_key, value_json) VALUES ('site.name', '"TestBoard PASKER ID"')
       ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
    )
    const before = await renameEntries()

    await runMigration()
    expect(await storedName()).toBe('TestBoard Pasker ID')
    expect(await renameEntries()).toBe(before + 1)

    await runMigration()
    expect(await storedName()).toBe('TestBoard Pasker ID')
    expect(await renameEntries()).toBe(before + 1)
  })

  it('leaves a name a Super Admin chose alone', async () => {
    await pool.query(
      `UPDATE system_settings SET value_json = '"Situs Uji Coba"' WHERE setting_key = 'site.name'`,
    )
    await runMigration()
    expect(await storedName()).toBe('Situs Uji Coba')
  })
})
