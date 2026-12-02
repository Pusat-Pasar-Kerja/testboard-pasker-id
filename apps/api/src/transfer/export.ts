import {
  aboutSheet,
  BUG_COLUMNS,
  buildXlsx,
  GROUP_COLUMNS,
  PARTICIPANT_COLUMNS,
  RESULT_COLUMNS,
  SCENARIO_COLUMNS,
  TRANSFER_SHEETS,
  transferSheet,
  ZIP_FOLDERS,
  zipSafeName,
  shortLinkUrl,
  type BugKey,
  type ExportQuery,
  type GroupKey,
  type Locale,
  type ParticipantKey,
  type ResultKey,
  type ScenarioKey,
  type TabularSheet,
  type TransferRecord,
} from '@testboard/shared'
import { deflateRawSync, gunzipSync } from 'node:zlib'
import { buffer } from 'node:stream/consumers'
import { iso, select, type Db } from '../db/tx.js'
import { shortLinksFor } from '../links/short-links.js'
import type { LocalStorage } from '../files/storage.js'
import { featureAssignments, participantRows } from '../uat/service.js'
import type { ZipSource } from './zip-stream.js'

export interface ExportProject {
  id: string
  code: string
  name: string
}

/** One servable file (processed and clean) of an owner, and where it goes in a ZIP. */
interface FileEntry {
  owner: string
  id: string
  key: string
  /** The original name with the extension of the bytes as stored (like a download). */
  name: string
  /** Text logs are stored gzip-compressed; a download always gives the original text. */
  gzip: boolean
  /** Path inside the ZIP, set by the sheet that lists it. */
  zipPath?: string
}

function storedName(original: string, objectKey: string): string {
  const ext = objectKey.replace(/\.gz$/, '').split('.').pop() ?? ''
  return `${original.replace(/\.[A-Za-z0-9]{1,10}$/, '')}.${ext}`
}

const OWNER_TABLES = {
  execution: { table: 'execution_files', column: 'execution_id', order: 'l.sort_order, l.id' },
  defect: { table: 'defect_files', column: 'defect_id', order: 'l.sort_order, l.id' },
  test_case: { table: 'test_case_files', column: 'test_case_id', order: 'l.id' },
} as const

async function ownerFiles(
  db: Db,
  owner: keyof typeof OWNER_TABLES,
  ids: string[],
): Promise<Map<string, FileEntry[]>> {
  const map = new Map<string, FileEntry[]>()
  const o = OWNER_TABLES[owner]
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500)
    const rows = await select<{
      owner_id: string
      id: string
      object_key: string
      original_filename: string
      compression_method: string | null
    }>(
      db,
      `SELECT l.${o.column} AS owner_id, f.id, f.object_key, f.original_filename,
              f.compression_method
         FROM ${o.table} l JOIN file_objects f ON f.id = l.file_object_id
        WHERE l.${o.column} IN (${chunk.map(() => '?').join(', ')})
          AND f.deleted_at IS NULL AND f.processing_status = 'READY' AND f.scan_status = 'CLEAN'
        ORDER BY ${o.order}`,
      chunk,
    )
    for (const row of rows) {
      const key = String(row.owner_id)
      const list = map.get(key) ?? []
      list.push({
        owner: key,
        id: String(row.id),
        key: row.object_key,
        name: storedName(row.original_filename, row.object_key),
        gzip: row.compression_method === 'GZIP',
      })
      map.set(key, list)
    }
  }
  return map
}

interface Filter {
  cycle?: string
  module?: string
  case?: string
  uat?: string
}

function caseFilter(filter: Filter, alias = 'tc'): { sql: string; params: unknown[] } {
  const where: string[] = []
  const params: unknown[] = []
  if (filter.cycle === 'none') where.push(`${alias}.cycle_id IS NULL`)
  else if (filter.cycle) {
    where.push(`${alias}.cycle_id = ?`)
    params.push(filter.cycle)
  }
  if (filter.module) {
    where.push('m.module_code = ?')
    params.push(filter.module)
  }
  if (filter.case) {
    where.push(`${alias}.id = ?`)
    params.push(filter.case)
  }
  return { sql: where.map((w) => ` AND ${w}`).join(''), params }
}

/** Short links for the files of an export (ADR 0026), made once per file and kept. */
async function fileCodes(
  db: Db,
  project: ExportProject,
  base: string | undefined,
  owners: Map<string, FileEntry[]>,
): Promise<Map<string, string>> {
  const files = [...owners.values()].flat()
  if (!base || files.length === 0) return new Map()
  return shortLinksFor(
    db,
    'FILE',
    project.id,
    files.map((f) => ({ id: String(f.id) })),
    null,
  )
}

const links = (base: string | undefined, codes: Map<string, string>, files: FileEntry[] = []) =>
  base
    ? files.flatMap((f) => {
        const code = codes.get(String(f.id))
        return code ? [shortLinkUrl(base, code)] : []
      })
    : []

// ---------------------------------------------------------------------------- scenarios

export async function scenarioSheet(
  db: Db,
  project: ExportProject,
  query: Pick<ExportQuery, 'cycle' | 'module' | 'case' | 'link_base' | 'locale'>,
  zip: boolean,
): Promise<{ sheet: TabularSheet; files: FileEntry[]; count: number }> {
  const filter = caseFilter(query)
  const rows = await select<{
    id: string
    case_code: string
    title: string
    actor_label: string | null
    preconditions: string | null
    test_steps_text: string | null
    expected_result: string | null
    priority_code: string
    test_type_code: string
    category: string | null
    requirement_refs: string | null
    case_status: string
    current_version: number
    phase: string | null
    module_code: string | null
    module_name: string | null
    latest_status: string | null
    latest_at: Date | null
  }>(
    db,
    `SELECT tc.id, tc.case_code, tc.title, tc.actor_label, tc.preconditions, tc.test_steps_text,
            tc.expected_result, tc.priority_code, tc.test_type_code, tc.category,
            tc.requirement_refs, tc.case_status, tc.current_version, cy.title AS phase,
            m.module_code, m.name AS module_name,
            (SELECT e.result_status FROM test_executions e
               JOIN test_run_cases lr ON lr.id = e.run_case_id
              WHERE lr.test_case_id = tc.id
              ORDER BY COALESCE(e.tested_at, e.created_at) DESC, e.id DESC LIMIT 1) AS latest_status,
            (SELECT COALESCE(e.tested_at, e.created_at) FROM test_executions e
               JOIN test_run_cases lr ON lr.id = e.run_case_id
              WHERE lr.test_case_id = tc.id
              ORDER BY COALESCE(e.tested_at, e.created_at) DESC, e.id DESC LIMIT 1) AS latest_at
       FROM test_cases tc
       LEFT JOIN test_cycles cy ON cy.id = tc.cycle_id
       LEFT JOIN modules m ON m.id = tc.module_id
      WHERE tc.project_id = ? AND tc.deleted_at IS NULL${filter.sql}
      ORDER BY cy.starts_on IS NULL, cy.starts_on, m.module_code, tc.case_code`,
    [project.id, ...filter.params],
  )
  const docs = await ownerFiles(
    db,
    'test_case',
    rows.map((r) => String(r.id)),
  )
  const codes = await fileCodes(db, project, query.link_base, docs)
  const files: FileEntry[] = []
  const records: TransferRecord<ScenarioKey>[] = rows.map((r) => {
    const own = docs.get(String(r.id)) ?? []
    for (const f of own) {
      f.zipPath = `${ZIP_FOLDERS.documents[query.locale]}/${zipSafeName(r.case_code)}/${zipSafeName(f.name)}`
      files.push(f)
    }
    return {
      code: r.case_code,
      phase: r.phase,
      module_code: r.module_code,
      module_name: r.module_name,
      title: r.title,
      actor: r.actor_label,
      preconditions: r.preconditions,
      steps: r.test_steps_text,
      expected: r.expected_result,
      priority: r.priority_code,
      type: r.test_type_code,
      category: r.category,
      requirements: r.requirement_refs,
      status: r.case_status,
      version: Number(r.current_version),
      latest_result: r.latest_status,
      latest_at: iso(r.latest_at),
      doc_links: links(query.link_base, codes, own),
      doc_files: own.map((f) => f.zipPath ?? ''),
    }
  })
  return {
    sheet: transferSheet(TRANSFER_SHEETS.scenarios, SCENARIO_COLUMNS, records, query.locale, {
      zip,
    }),
    files,
    count: rows.length,
  }
}

// ------------------------------------------------------------------------------ results

export async function resultSheet(
  db: Db,
  project: ExportProject,
  query: Pick<ExportQuery, 'cycle' | 'module' | 'case' | 'uat' | 'link_base' | 'locale'>,
  zip: boolean,
): Promise<{ sheet: TabularSheet; files: FileEntry[]; count: number }> {
  const filter = caseFilter(query)
  const uat = query.uat ? ' AND r.id = ?' : ''
  const rows = await select<{
    id: string
    case_code: string
    title: string
    phase: string | null
    module_code: string | null
    run_name: string
    run_kind: string
    attempt_number: number
    result_status: string
    actual_result: string | null
    notes: string | null
    reporter_name: string | null
    reporter_email: string | null
    legacy_tester_name: string | null
    tester_name: string | null
    tester_email: string | null
    tested_at: Date | null
    browser_name: string | null
    device_name: string | null
    operating_system: string | null
  }>(
    db,
    `SELECT e.id, tc.case_code, tc.title, cy.title AS phase, m.module_code, r.name AS run_name,
            r.run_kind, e.attempt_number, e.result_status, e.actual_result, e.notes,
            e.reporter_name, e.reporter_email, e.legacy_tester_name,
            u.display_name AS tester_name, u.email AS tester_email,
            COALESCE(e.tested_at, e.created_at) AS tested_at,
            e.browser_name, e.device_name, e.operating_system
       FROM test_executions e
       JOIN test_run_cases trc ON trc.id = e.run_case_id
       JOIN test_runs r ON r.id = trc.test_run_id
       JOIN test_cases tc ON tc.id = trc.test_case_id
       LEFT JOIN test_cycles cy ON cy.id = tc.cycle_id
       LEFT JOIN modules m ON m.id = tc.module_id
       LEFT JOIN users u ON u.id = e.tester_id
      WHERE r.project_id = ?${filter.sql}${uat}
      ORDER BY tc.case_code, COALESCE(e.tested_at, e.created_at), e.id`,
    [project.id, ...filter.params, ...(query.uat ? [query.uat] : [])],
  )
  const ids = rows.map((r) => String(r.id))
  const evidence = await ownerFiles(db, 'execution', ids)
  const bugs = new Map<string, string[]>()
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500)
    if (chunk.length === 0) break
    const linked = await select<{ execution_id: string; bug_code: string }>(
      db,
      `SELECT l.execution_id, d.bug_code FROM defect_execution_links l
         JOIN defects d ON d.id = l.defect_id
        WHERE l.execution_id IN (${chunk.map(() => '?').join(', ')})
        ORDER BY d.bug_code`,
      chunk,
    )
    for (const row of linked) {
      const key = String(row.execution_id)
      bugs.set(key, [...(bugs.get(key) ?? []), row.bug_code])
    }
  }
  const codes = await fileCodes(db, project, query.link_base, evidence)
  const files: FileEntry[] = []
  const withoutUat = query.locale === 'en' ? 'Without a UAT' : 'Tanpa UAT'
  const records: TransferRecord<ResultKey>[] = rows.map((r) => {
    const own = evidence.get(String(r.id)) ?? []
    own.forEach((f, index) => {
      f.zipPath = `${ZIP_FOLDERS.evidence[query.locale]}/${zipSafeName(r.case_code)}/${zipSafeName(
        `${r.attempt_number}-${index + 1} ${f.name}`,
      )}`
      files.push(f)
    })
    // "Dilaporkan oleh": the name given with the result, else the old text name or the account.
    const reporter = r.reporter_name ?? r.legacy_tester_name ?? r.tester_name
    const email = r.reporter_name ? r.reporter_email : r.legacy_tester_name ? null : r.tester_email
    return {
      code: r.case_code,
      title: r.title,
      phase: r.phase,
      module_code: r.module_code,
      source: r.run_kind === 'ROUTINE' ? withoutUat : r.run_name,
      attempt: Number(r.attempt_number),
      result: r.result_status,
      actual: r.actual_result,
      notes: r.notes,
      reporter,
      reporter_email: email,
      tested_at: iso(r.tested_at),
      browser: r.browser_name,
      device: r.device_name,
      os: r.operating_system,
      evidence_links: links(query.link_base, codes, own),
      evidence_files: own.map((f) => f.zipPath ?? ''),
      bugs: bugs.get(String(r.id)) ?? [],
    }
  })
  return {
    sheet: transferSheet(TRANSFER_SHEETS.results, RESULT_COLUMNS, records, query.locale, { zip }),
    files,
    count: rows.length,
  }
}

// --------------------------------------------------------------------------------- bugs

export async function bugSheet(
  db: Db,
  project: ExportProject,
  query: Pick<ExportQuery, 'cycle' | 'module' | 'link_base' | 'locale'>,
  zip: boolean,
): Promise<{ sheet: TabularSheet; files: FileEntry[]; count: number }> {
  const where: string[] = []
  const params: unknown[] = []
  if (query.cycle === 'none') where.push('d.cycle_id IS NULL')
  else if (query.cycle) {
    where.push('d.cycle_id = ?')
    params.push(query.cycle)
  }
  if (query.module) {
    where.push('m.module_code = ?')
    params.push(query.module)
  }
  const rows = await select<{
    id: string
    bug_code: string
    title: string
    description: string | null
    steps_to_reproduce: string | null
    expected_behavior: string | null
    actual_behavior: string | null
    severity_code: string
    priority_code: string
    status_code: string
    phase: string | null
    module_code: string | null
    reporter_name: string | null
    legacy_reporter_name: string | null
    reporter_contact: string | null
    assignee_name: string | null
    environment_name: string | null
    build_version: string | null
    fixed_in_version: string | null
    created_at: Date
    updated_at: Date
  }>(
    db,
    `SELECT d.id, d.bug_code, d.title, d.description, d.steps_to_reproduce, d.expected_behavior,
            d.actual_behavior, d.severity_code, d.priority_code, d.status_code,
            cy.title AS phase, m.module_code, ru.display_name AS reporter_name,
            d.legacy_reporter_name, d.reporter_contact, au.display_name AS assignee_name,
            d.environment_name, d.build_version, d.fixed_in_version, d.created_at, d.updated_at
       FROM defects d
       LEFT JOIN test_cycles cy ON cy.id = d.cycle_id
       LEFT JOIN modules m ON m.id = d.module_id
       LEFT JOIN users ru ON ru.id = d.reported_by
       LEFT JOIN users au ON au.id = d.assigned_to
      WHERE d.project_id = ? AND (d.source_kind <> 'PUBLIC' OR d.reviewed_at IS NOT NULL)
            ${where.map((w) => ` AND ${w}`).join('')}
      ORDER BY d.bug_code`,
    [project.id, ...params],
  )
  const ids = rows.map((r) => String(r.id))
  const attachments = await ownerFiles(db, 'defect', ids)
  const scenarios = new Map<string, string[]>()
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500)
    if (chunk.length === 0) break
    const linked = await select<{ defect_id: string; case_code: string }>(
      db,
      `SELECT DISTINCT l.defect_id, tc.case_code FROM defect_execution_links l
         JOIN test_executions e ON e.id = l.execution_id
         JOIN test_run_cases trc ON trc.id = e.run_case_id
         JOIN test_cases tc ON tc.id = trc.test_case_id
        WHERE l.defect_id IN (${chunk.map(() => '?').join(', ')})
        ORDER BY tc.case_code`,
      chunk,
    )
    for (const row of linked) {
      const key = String(row.defect_id)
      scenarios.set(key, [...(scenarios.get(key) ?? []), row.case_code])
    }
  }
  const codes = await fileCodes(db, project, query.link_base, attachments)
  const files: FileEntry[] = []
  const records: TransferRecord<BugKey>[] = rows.map((r) => {
    const own = attachments.get(String(r.id)) ?? []
    own.forEach((f, index) => {
      f.zipPath = `${ZIP_FOLDERS.attachments[query.locale]}/${zipSafeName(r.bug_code)}/${zipSafeName(
        `${index + 1} ${f.name}`,
      )}`
      files.push(f)
    })
    // A table card account reports for its group: the person's name is the useful one.
    const reporter = [r.reporter_name, r.legacy_reporter_name].filter(Boolean).join(' · ') || null
    return {
      code: r.bug_code,
      title: r.title,
      description: r.description,
      steps: r.steps_to_reproduce,
      expected: r.expected_behavior,
      actual: r.actual_behavior,
      severity: r.severity_code,
      priority: r.priority_code,
      status: r.status_code,
      phase: r.phase,
      module_code: r.module_code,
      scenarios: scenarios.get(String(r.id)) ?? [],
      reporter,
      reporter_contact: r.reporter_contact,
      assignee: r.assignee_name,
      environment: r.environment_name,
      build: r.build_version,
      fixed_in: r.fixed_in_version,
      created_at: iso(r.created_at),
      updated_at: iso(r.updated_at),
      evidence_links: links(query.link_base, codes, own),
      evidence_files: own.map((f) => f.zipPath ?? ''),
    }
  })
  return {
    sheet: transferSheet(TRANSFER_SHEETS.bugs, BUG_COLUMNS, records, query.locale, { zip }),
    files,
    count: rows.length,
  }
}

// ---------------------------------------------------------------------------------- UAT

/** A UAT's people, groups (never their card codes) and the features each one works on. */
export async function uatSheets(
  db: Db,
  runId: string,
  locale: Locale,
): Promise<{ sheets: TabularSheet[]; count: number }> {
  const [people, assignments, groups] = await Promise.all([
    participantRows(db, runId),
    featureAssignments(db, runId),
    select<{ id: string; name: string; table_number: number | null; valid_until: Date | null }>(
      db,
      `SELECT id, name, table_number, valid_until FROM workshop_tables
        WHERE run_id = ? ORDER BY table_number IS NULL, table_number, name`,
      [runId],
    ),
  ])
  const featuresOfPerson = new Map<string, string[]>()
  const featuresOfGroup = new Map<string, string[]>()
  for (const assignment of assignments) {
    for (const person of assignment.people) {
      featuresOfPerson.set(person.id, [
        ...(featuresOfPerson.get(person.id) ?? []),
        assignment.module.name,
      ])
    }
    for (const group of assignment.groups) {
      featuresOfGroup.set(group.id, [
        ...(featuresOfGroup.get(group.id) ?? []),
        assignment.module.name,
      ])
    }
  }
  const accountLabel = (row: (typeof people)[number]) => {
    const labels =
      locale === 'en'
        ? { none: 'No account', active: 'Active', waiting: 'Not activated yet' }
        : { none: 'Tanpa akun', active: 'Aktif', waiting: 'Belum aktif' }
    if (row.user_id === null) return labels.none
    return Number(row.has_password) === 1 ? labels.active : labels.waiting
  }
  const participantRecords: TransferRecord<ParticipantKey>[] = people.map((p) => ({
    name: p.display_name,
    email: p.email,
    group: p.group_name,
    table_number: p.table_number === null ? null : Number(p.table_number),
    features: featuresOfPerson.get(String(p.id)) ?? [],
    contact_email: p.contact_email,
    account: accountLabel(p),
  }))
  const groupRecords: TransferRecord<GroupKey>[] = groups.map((g) => ({
    table_number: g.table_number === null ? null : Number(g.table_number),
    name: g.name,
    features: featuresOfGroup.get(String(g.id)) ?? [],
    people: people.filter((p) => String(p.table_id) === String(g.id)).map((p) => p.display_name),
    valid_until: iso(g.valid_until),
  }))
  return {
    sheets: [
      transferSheet(TRANSFER_SHEETS.participants, PARTICIPANT_COLUMNS, participantRecords, locale),
      transferSheet(TRANSFER_SHEETS.groups, GROUP_COLUMNS, groupRecords, locale),
    ],
    count: people.length,
  }
}

// ------------------------------------------------------------------------------- files

export const workbookBytes = (sheets: TabularSheet[]) =>
  buildXlsx(sheets, { deflate: (data) => new Uint8Array(deflateRawSync(data)) })

export function about(
  project: ExportProject,
  locale: Locale,
  content: string,
  downloadedBy: string,
): TabularSheet {
  return aboutSheet(locale, { project: `${project.code} - ${project.name}`, content, downloadedBy })
}

/** ZIP entries for files listed in a sheet (one read at a time). */
export function fileSources(storage: LocalStorage, files: FileEntry[]): ZipSource[] {
  return files.map((file) => ({
    name: file.zipPath ?? zipSafeName(file.name),
    load: async () => {
      try {
        const bytes = await buffer(storage.read(file.key))
        return new Uint8Array(file.gzip ? gunzipSync(bytes) : bytes)
      } catch {
        // A file missing on disk is left out; the sheet still lists it.
        return null
      }
    },
  }))
}
