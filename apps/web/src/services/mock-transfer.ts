import {
  aboutSheet,
  ACCOUNT_COLUMNS,
  BUG_COLUMNS,
  DEV_ITEM_COLUMNS,
  compareDevRows,
  DEV_WORKBOOK_TERMS,
  devPercent,
  buildXlsx,
  buildZip,
  exportQuerySchema,
  fileLink,
  maskedEmail,
  PARTICIPANT_COLUMNS,
  personalDataSearchSchema,
  RESULT_COLUMNS,
  SCENARIO_COLUMNS,
  TRANSFER_SHEETS,
  transferFileName,
  transferSheet,
  XLSX_MIME,
  type Locale,
  type PersonalDataCounts,
  type Permission,
  type TabularSheet,
} from '@testboard/shared'
import type { MockDb, MockProject } from '../mocks/seed'
import { ApiClientError } from './api-client'
import type { DataSource } from './data-source'
import { devFeatureDtos } from './mock-development'

type TransferMethods = Pick<
  DataSource,
  | 'exportProjectData'
  | 'previewImport'
  | 'applyImport'
  | 'exportAccounts'
  | 'previewAccountImport'
  | 'applyAccountImport'
  | 'searchPersonalData'
  | 'erasePersonalData'
>

export interface TransferDeps {
  db: MockDb
  delay: <T>(value: () => T) => Promise<T>
  project: (code: string) => MockProject
  requireRole: (projectId: string, permission: Permission) => void
  isSuperAdmin: () => boolean
}

/** Imports read the workbook on the server (ZIP checks, images): the demo only explains. */
const demoOnly = (): never => {
  throw new ApiClientError(422, 'VALIDATION_ERROR', 'Not in the demo', 'mock-request', [
    { field: 'file', message: 'DEMO_IMPORT' },
  ])
}

const forbidden = (): never => {
  throw new ApiClientError(403, 'FORBIDDEN', 'Not allowed', 'mock-request')
}

/**
 * Demo version of "Unduh" and "Data pribadi" (ADR 0022, 0023): the same sheets and columns
 * as the server, built in the browser from the demo data. Files themselves are not packed.
 */
export function createMockTransfer(deps: TransferDeps): TransferMethods {
  const { db, delay } = deps
  const base = () => `${window.location.origin}/`
  const userName = (id: string | null | undefined) =>
    db.users.find((u) => u.id === id)?.display_name ?? null
  const cycleTitle = (id: string | null | undefined) =>
    db.cycles.find((c) => c.id === id)?.title ?? null
  const moduleOf = (id: string | null | undefined) => db.modules.find((m) => m.id === id)

  const workbook = (sheets: TabularSheet[]) => new Blob([buildXlsx(sheets)], { type: XLSX_MIME })

  function scenarioSheet(p: MockProject, locale: Locale, cycle?: string, module?: string) {
    const cases = db.cases
      .filter((c) => c.projectId === p.id)
      .filter((c) => (cycle === 'none' ? !c.cycleId : !cycle || c.cycleId === cycle))
      .filter((c) => !module || moduleOf(c.moduleId)?.module_code === module)
      .sort((a, b) => a.case_code.localeCompare(b.case_code))
    return transferSheet(
      TRANSFER_SHEETS.scenarios,
      SCENARIO_COLUMNS,
      cases.map((c) => ({
        code: c.case_code,
        phase: cycleTitle(c.cycleId),
        module_code: moduleOf(c.moduleId)?.module_code ?? null,
        module_name: moduleOf(c.moduleId)?.name ?? null,
        title: c.title,
        actor: c.actor_label,
        preconditions: c.preconditions,
        steps: c.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
        expected: c.expected_result,
        priority: c.priority_code,
        type: c.test_type_code,
        category: c.category,
        requirements: c.requirement_refs,
        status: c.case_status,
        version: c.current_version,
      })),
      locale,
    )
  }

  function resultSheet(p: MockProject, locale: Locale, filter: { case?: string; uat?: string }) {
    const rows = db.executions.flatMap((e) => {
      const rc = db.runCases.find((x) => x.id === e.runCaseId)
      const run = rc ? db.runs.find((r) => r.id === rc.runId) : undefined
      const c = rc ? db.cases.find((x) => x.id === rc.caseId) : undefined
      if (!rc || !run || !c || run.projectId !== p.id) return []
      if (filter.case && c.id !== filter.case) return []
      if (filter.uat && run.id !== filter.uat) return []
      const tester = db.users.find((u) => u.id === e.testerId)
      return [
        {
          code: c.case_code,
          title: c.title,
          phase: cycleTitle(c.cycleId),
          module_code: moduleOf(c.moduleId)?.module_code ?? null,
          source:
            run.kind === 'ROUTINE' ? (locale === 'en' ? 'Without a UAT' : 'Tanpa UAT') : run.name,
          attempt: e.attempt_number,
          result: e.result_status,
          actual: e.actual_result,
          notes: e.notes ?? null,
          reporter: e.reporterName ?? e.legacyTester ?? tester?.display_name ?? null,
          reporter_email: e.reporterName
            ? (e.reporterEmail ?? null)
            : e.legacyTester
              ? null
              : (tester?.email ?? null),
          tested_at: e.tested_at,
          evidence_links: (e.files ?? []).map((f) => fileLink(base(), p.project_code, f.fileId)),
        },
      ]
    })
    return transferSheet(TRANSFER_SHEETS.results, RESULT_COLUMNS, rows, locale)
  }

  function bugSheet(p: MockProject, locale: Locale) {
    return transferSheet(
      TRANSFER_SHEETS.bugs,
      BUG_COLUMNS,
      db.defects
        .filter((d) => d.projectId === p.id && (d.source_kind !== 'PUBLIC' || d.reviewedAt))
        .sort((a, b) => a.bug_code.localeCompare(b.bug_code))
        .map((d) => ({
          code: d.bug_code,
          title: d.title,
          description: d.description,
          steps: d.steps_to_reproduce,
          expected: d.expected_behavior,
          actual: d.actual_behavior,
          severity: d.severity_code,
          priority: d.priority_code,
          status: d.status_code,
          phase: cycleTitle(d.cycleId),
          module_code: moduleOf(d.moduleId)?.module_code ?? null,
          reporter: [userName(d.reportedBy), d.legacyReporterName].filter(Boolean).join(' · '),
          reporter_contact: d.reporterContact ?? null,
          assignee: userName(d.assignedTo),
          environment: d.environment_name,
          build: d.build_version,
          fixed_in: d.fixed_in_version,
          created_at: d.created_at,
          updated_at: d.updated_at,
          evidence_links: (d.files ?? []).map((f) => fileLink(base(), p.project_code, f.fileId)),
        })),
      locale,
    )
  }

  /** Pengembangan: the workbook's columns in its own words, plus each row's Fitur code. */
  function devItemSheet(p: MockProject, locale: Locale) {
    const records = devFeatureDtos(db, p.id)
      .flatMap((feature) => feature.rows.map((row) => ({ feature, row })))
      .sort((a, b) => compareDevRows(a.row, b.row))
      .map(({ feature, row }) => ({
        code: row.code,
        phase: row.phase_label,
        title: feature.module.name,
        release: row.release_label,
        owner: row.product_owner,
        priority: row.priority ? DEV_WORKBOOK_TERMS.priority[row.priority] : null,
        stage: DEV_WORKBOOK_TERMS.stage[row.stage],
        status: DEV_WORKBOOK_TERMS.status[row.status],
        progress: row.progress_pct,
        target: row.target_text,
        dev_pct: row.dev_pct,
        qa_pct: devPercent(row, feature.tests, 'qa').value,
        uat_pct: devPercent(row, feature.tests, 'uat').value,
        follow_up: row.follow_up,
        updated_on: row.last_update_on,
        feature_code: feature.module.module_code,
      }))
    return transferSheet(TRANSFER_SHEETS.devitems, DEV_ITEM_COLUMNS, records, locale)
  }

  function participantSheet(runId: string, locale: Locale) {
    return transferSheet(
      TRANSFER_SHEETS.participants,
      PARTICIPANT_COLUMNS,
      db.participants
        .filter((m) => m.runId === runId)
        .map((m) => {
          const table = db.tables.find((t) => t.id === m.tableId)
          return {
            name: m.name,
            email: m.userId ? (db.users.find((u) => u.id === m.userId)?.email ?? null) : null,
            group: table?.name ?? null,
            table_number: table?.tableNumber ?? null,
            contact_email: m.contactEmail ?? null,
          }
        }),
      locale,
    )
  }

  const me = () => userName(db.currentUserId) ?? ''
  const about = (p: MockProject, locale: Locale, content: string) =>
    aboutSheet(locale, { project: `${p.project_code} - ${p.name}`, content, downloadedBy: me() })

  const counts = (email: string): PersonalDataCounts => ({
    results: db.executions.filter((e) => e.reporterEmail === email).length,
    table_contacts: db.participants.filter((p) => p.contactEmail === email).length,
    bug_contacts: db.defects.filter((d) => d.reporterContact?.toLowerCase() === email).length,
    recovery_requests: 0,
    login_records: 0,
    activity_mentions: 0,
  })

  return {
    exportProjectData: (code, what, query) =>
      delay(() => {
        const p = deps.project(code)
        deps.requireRole(p.id, 'report.export')
        const q = exportQuerySchema.parse(query)
        const locale = q.locale
        const label = (name: string) => transferFileName(p.project_code, name, q.format)
        if (what === 'scenarios') {
          const sheet = scenarioSheet(p, locale, q.cycle, q.module)
          return {
            blob: workbook([sheet, about(p, locale, sheet.name)]),
            filename: label('skenario'),
          }
        }
        if (what === 'results') {
          const sheet = resultSheet(p, locale, { case: q.case, uat: q.uat })
          return { blob: workbook([sheet, about(p, locale, sheet.name)]), filename: label('hasil') }
        }
        if (what === 'bugs') {
          const sheet = bugSheet(p, locale)
          return {
            blob: workbook([sheet, about(p, locale, sheet.name)]),
            filename: label('masalah'),
          }
        }
        if (what === 'devitems') {
          const sheet = devItemSheet(p, locale)
          return {
            blob: workbook([sheet, about(p, locale, sheet.name)]),
            filename: label(locale === 'en' ? 'development' : 'pengembangan'),
          }
        }
        if (what === 'uat') {
          const run = db.runs.find((r) => r.id === q.uat && r.projectId === p.id)
          if (!run) throw new ApiClientError(404, 'NOT_FOUND', 'Not found', 'mock-request')
          const sheets = [
            participantSheet(run.id, locale),
            resultSheet(p, locale, { uat: run.id }),
            about(p, locale, `UAT ${run.name}`),
          ]
          return { blob: workbook(sheets), filename: label(`uat-${run.name}`) }
        }
        const encoder = new TextEncoder()
        const zip = buildZip([
          { name: 'Skenario.xlsx', data: buildXlsx([scenarioSheet(p, locale)]) },
          { name: 'Hasil.xlsx', data: buildXlsx([resultSheet(p, locale, {})]) },
          { name: 'Masalah.xlsx', data: buildXlsx([bugSheet(p, locale)]) },
          { name: 'Pengembangan.xlsx', data: buildXlsx([devItemSheet(p, locale)]) },
          {
            name: 'BACA-SAYA.txt',
            data: encoder.encode(
              'Data demo TestBoard Pasker ID. Berkas bukti tidak ikut di mode demo.\r\n',
            ),
          },
        ])
        return {
          blob: new Blob([zip], { type: 'application/zip' }),
          filename: transferFileName(p.project_code, 'semua', 'zip'),
        }
      }),
    previewImport: () => delay(demoOnly),
    applyImport: () => delay(demoOnly),
    exportAccounts: (locale) =>
      delay(() => {
        if (!deps.isSuperAdmin()) forbidden()
        const sheet = transferSheet(
          TRANSFER_SHEETS.accounts,
          ACCOUNT_COLUMNS,
          db.users
            .filter((u) => u.kind !== 'TABLE')
            .map((u) => ({ name: u.display_name, email: u.email })),
          locale,
        )
        return {
          blob: workbook([sheet]),
          filename: transferFileName('TestBoard', locale === 'en' ? 'accounts' : 'akun', 'xlsx'),
        }
      }),
    previewAccountImport: () => delay(demoOnly),
    applyAccountImport: () => delay(demoOnly),
    searchPersonalData: (email) =>
      delay(() => {
        if (!deps.isSuperAdmin()) forbidden()
        const parsed = personalDataSearchSchema.parse({ email })
        const user = db.users.find((u) => u.email.toLowerCase() === parsed.email)
        return {
          email: parsed.email,
          account: user
            ? {
                id: user.id,
                display_name: user.display_name,
                is_active: true,
                system_role: null,
                is_permanent: false,
                participations: db.participants.filter((p) => p.userId === user.id).length,
              }
            : null,
          counts: counts(parsed.email),
        }
      }),
    erasePersonalData: (email) =>
      delay(() => {
        if (!deps.isSuperAdmin()) forbidden()
        const parsed = personalDataSearchSchema.parse({ email })
        const before = counts(parsed.email)
        for (const e of db.executions) {
          if (e.reporterEmail === parsed.email) {
            e.reporterName = 'Data dihapus'
            e.reporterEmail = null
          }
        }
        for (const p of db.participants) if (p.contactEmail === parsed.email) p.contactEmail = null
        for (const d of db.defects) {
          if (d.reporterContact?.toLowerCase() === parsed.email) {
            d.reporterContact = null
            d.legacyReporterName = null
          }
        }
        const user = db.users.find((u) => u.email.toLowerCase() === parsed.email)
        if (user && user.id !== db.currentUserId) {
          user.display_name = 'Akun dihapus'
          user.email = `hapus-${user.id}@akun.invalid`
        }
        return {
          email_masked: maskedEmail(parsed.email),
          counts: before,
          account: user ? (user.id === db.currentUserId ? 'KEPT' : 'ANONYMISED') : 'NONE',
        }
      }),
  }
}
