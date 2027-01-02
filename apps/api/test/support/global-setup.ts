import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import mysql from 'mysql2/promise'

/** Test files run side by side, each worker in a database of its own. */
export const TEST_WORKERS = 4
const databaseOf = (worker: number) =>
  worker === 1 ? 'testboard_test' : `testboard_test_${worker}`

/** The database of this test worker (Vitest numbers its workers from 1). */
export const TEST_DATABASE = databaseOf(Number(process.env.VITEST_POOL_ID ?? 1))

const repoRoot = new URL('../../../../', import.meta.url)

/** The local root client settings (never printed): also used by the migration tests. */
export function readCnf(): Record<string, string> {
  const file = new URL('.local-db/root-client.cnf', repoRoot)
  if (!existsSync(file)) throw new Error('Local database not initialised. Run: npm run db:init')
  const values: Record<string, string> = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([a-z_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (match?.[1] && match[2] !== undefined) values[match[1]] = match[2]
  }
  return values
}

/**
 * Builds the fresh test databases on the LOCAL instance before integration tests: baseline
 * schema + all migrations, and CRUD-only grants for the dev app user (same shape as
 * production). The developer's `testboard` database is never touched by tests.
 */
export default async function setup() {
  // Evidence written by earlier test runs (gitignored, on the repo drive).
  rmSync(new URL('.private-storage/test/', repoRoot), { recursive: true, force: true })
  const cnf = readCnf()
  if (!['127.0.0.1', 'localhost'].includes(cnf.host ?? '')) {
    throw new Error('Integration tests only run against the local database.')
  }
  await Promise.all(
    Array.from({ length: TEST_WORKERS }, (_, i) => buildDatabase(cnf, databaseOf(i + 1))),
  )
}

async function buildDatabase(cnf: Record<string, string>, name: string) {
  const conn = await mysql.createConnection({
    host: cnf.host,
    port: Number(cnf.port),
    user: cnf.user,
    password: cnf.password,
    multipleStatements: true,
  })
  try {
    await conn.query(`DROP DATABASE IF EXISTS ${name}`)
    await conn.query(`CREATE DATABASE ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`)
    await conn.query(`USE ${name}`)
    const baseline = readFileSync(
      new URL('database/baseline/schema_baseline_reference.sql', repoRoot),
      'utf8',
    ).replace(/^USE\s+`?testboard`?\s*;/im, '')
    await conn.query(baseline)
    const migrations = new URL('database/migrations/', repoRoot)
    for (const file of readdirSync(migrations)
      .filter((f) => /^\d{4}_.+\.sql$/.test(f))
      .sort()) {
      await conn.query(readFileSync(new URL(file, migrations), 'utf8'))
    }
    for (const host of ['127.0.0.1', 'localhost']) {
      await conn.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ${name}.* TO 'testboard_dev'@'${host}'`,
      )
    }
  } finally {
    await conn.end()
  }
}
