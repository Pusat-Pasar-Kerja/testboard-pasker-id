import {
  ACCOUNT_COLUMNS,
  emptyTransferCounts,
  exportQuerySchema,
  resultImportOptionsSchema,
  scenarioImportOptionsSchema,
  TRANSFER_LIMITS,
  TRANSFER_SHEETS,
  transferApplySchema,
  transferFileName,
  transferSheet,
  XLSX_MIME,
  zipSafeName,
  type AccountKey,
  type Locale,
  type TabularSheet,
  type TransferImportKind,
  type TransferOutcome,
  type TransferPreview,
  type TransferRecord,
} from '@testboard/shared'
import { Hono, type Context } from 'hono'
import type { Pool } from 'mysql2/promise'
import { readFile, rm } from 'node:fs/promises'
import { requirePermission } from '../access/project-access.js'
import { requireSuperAdmin } from '../auth/middleware.js'
import { iso, select, selectOne } from '../db/tx.js'
import type { FileService } from '../files/pipeline.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { parseBody, parseWith } from '../lib/validation.js'
import {
  about,
  bugSheet,
  fileSources,
  resultSheet,
  scenarioSheet,
  uatSheets,
  workbookBytes,
  type ExportProject,
} from '../transfer/export.js'
import {
  applyBug,
  applyResult,
  applyScenario,
  ImportedUats,
  planBugs,
  planResults,
  planScenarios,
  type ImportContext,
  type Plan,
  type PlannedRow,
} from '../transfer/import-project.js'
import { applyAccount, applyUat, planAccounts, planUat } from '../transfer/import-people.js'
import type { ImportJobs, ImportProgress } from '../transfer/jobs.js'
import { ImportFiles, readImportSource, SourceError } from '../transfer/source.js'
import type { ImportStaging } from '../transfer/staging.js'
import { zipStream, type ZipSource } from '../transfer/zip-stream.js'
import type { AppEnv } from '../types.js'
import { loadUat } from '../uat/service.js'
import { applyDevItem, devItemSheet, planDevItems } from '../transfer/import-development.js'
import { receiveSource } from './imports.js'

const PROJECT_KINDS = ['scenarios', 'results', 'bugs', 'uat', 'devitems'] as const
type ProjectKind = (typeof PROJECT_KINDS)[number]

function queryOf(query: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''))
}

const invalidFile = (message: string) =>
  new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
    { field: 'file', message },
  ])

const LABELS: Record<Locale, Record<string, string>> = {
  id: {
    scenarios: 'skenario',
    results: 'hasil',
    bugs: 'masalah',
    uat: 'uat',
    devitems: 'pengembangan',
    all: 'semua',
    accounts: 'akun',
  },
  en: {
    scenarios: 'scenarios',
    results: 'results',
    bugs: 'problems',
    uat: 'uat',
    devitems: 'development',
    all: 'everything',
    accounts: 'accounts',
  },
}

const README: Record<Locale, (project: ExportProject) => string> = {
  id: (p) =>
    [
      `TestBoard Pasker ID - ${p.code} (${p.name})`,
      '',
      'Isi ZIP ini:',
      '- Skenario.xlsx: semua skenario per Fase dan Fitur.',
      '- Hasil.xlsx: setiap percobaan, dari UAT maupun Tanpa UAT, dengan pelapornya.',
      '- Masalah.xlsx: semua masalah di Bug Reporting.',
      '- Pengembangan.xlsx: baris workbook progres pengembangan dengan fitur terkaitnya.',
      '- UAT/: satu berkas per UAT (peserta, kelompok, fitur, hasil).',
      '- Bukti/, Dokumen acuan/, Lampiran masalah/: berkas yang disebut di kolom "Berkas" setiap Excel.',
      '',
      'Berkas ini berisi data pribadi (nama dan email). Simpan dengan aman dan jangan dibagikan di luar tim.',
      'Setiap Excel bisa diubah lalu diimpor lagi lewat tombol Impor di halaman yang sesuai.',
      '',
    ].join('\r\n'),
  en: (p) =>
    [
      `TestBoard Pasker ID - ${p.code} (${p.name})`,
      '',
      'This ZIP holds:',
      '- Scenarios.xlsx: every scenario by Phase and Feature.',
      '- Results.xlsx: every attempt, from a UAT or without one, with its reporter.',
      '- Problems.xlsx: every problem in Bug Reporting.',
      '- Development.xlsx: the rows of the development progress workbook with their linked features.',
      '- UAT/: one file per UAT (participants, groups, features, results).',
      '- Evidence/, Reference documents/, Problem attachments/: the files named in the "files" columns.',
      '',
      'These files hold personal data (names and emails). Keep them safe and do not share them outside the team.',
      'Each workbook can be edited and imported again with the Import button on its page.',
      '',
    ].join('\r\n'),
}

async function downloaderName(pool: Pool, c: Context<AppEnv>): Promise<string> {
  const userId = c.get('auth')?.userId
  if (!userId) return ''
  const row = await selectOne<{ display_name: string }>(
    pool,
    'SELECT display_name FROM users WHERE id = ?',
    [userId],
  )
  return row?.display_name ?? ''
}

function xlsxResponse(c: Context<AppEnv>, filename: string, sheets: TabularSheet[]) {
  const bytes = workbookBytes(sheets)
  c.header('Content-Type', XLSX_MIME)
  c.header('Content-Disposition', `attachment; filename="${filename}"`)
  c.header('X-Content-Type-Options', 'nosniff')
  return c.body(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  )
}

function zipResponse(c: Context<AppEnv>, filename: string, sources: ZipSource[]) {
  c.header('Content-Type', 'application/zip')
  c.header('Content-Disposition', `attachment; filename="${filename}"`)
  c.header('X-Content-Type-Options', 'nosniff')
  return c.body(
    zipStream(sources, (error) => console.error('[transfer] ZIP download stopped', error)),
  )
}

const workbookSource = (name: string, sheets: TabularSheet[]): ZipSource => ({
  name,
  load: async () => workbookBytes(sheets),
  compress: false,
})

function previewOf<P>(
  kind: TransferImportKind,
  token: string,
  filename: string,
  plan: Plan<P>,
): TransferPreview {
  const counts = emptyTransferCounts()
  for (const row of plan.rows) counts[row.action] += 1
  return {
    kind,
    token,
    filename,
    counts,
    files: { linked: plan.files.linked, uploaded: plan.files.inZip, missing: plan.files.missing },
    rows: plan.rows.slice(0, TRANSFER_LIMITS.previewRows).map((row) => ({
      sheet: row.sheet,
      row: row.row,
      action: row.action,
      label: row.label,
      messages: row.messages,
    })),
    held_features: [...(plan.held?.values() ?? [])].sort((a, b) =>
      a.module_code.localeCompare(b.module_code, 'id', { numeric: true }),
    ),
  }
}

/**
 * Runs the planned rows one by one; a row that fails is counted and the rest go on. `progress`
 * tells a "Terapkan" that went on in the background how far it is (v1.12.1).
 */
async function applyRows<P>(
  rows: PlannedRow<P>[],
  apply: (row: PlannedRow<P>) => Promise<void>,
  progress: ImportProgress = { done: 0, total: 0 },
): Promise<TransferOutcome['counts']> {
  const counts = emptyTransferCounts()
  progress.total = rows.length
  for (const row of rows) {
    if (row.action !== 'CREATE' && row.action !== 'UPDATE') {
      counts[row.action] += 1
      progress.done += 1
      continue
    }
    try {
      await apply(row)
      counts[row.action] += 1
    } catch (error) {
      if (!(error instanceof AppError)) console.error('[transfer] import row failed', error)
      counts.ERROR += 1
    }
    progress.done += 1
  }
  return counts
}

/**
 * Download and import of a project's data in TestBoard's own files (ADR 0022). Downloads are
 * for the people who manage the project; imports always show a preview before anything is
 * written, and "Terapkan" re-checks the same upload against the current data. A "Terapkan"
 * that takes long goes on in the background (`jobs`, v1.12.1).
 */
export function transferRoutes(
  pool: Pool,
  files: FileService,
  staging: ImportStaging,
  jobs: ImportJobs,
) {
  const routes = new Hono<AppEnv>()

  routes.get('/export/:what', requirePermission('report.export'), async (c) => {
    const project = c.get('project')
    const what = c.req.param('what')
    const query = parseWith(exportQuerySchema, queryOf(c.req.query()))
    const by = await downloaderName(pool, c)
    const labels = LABELS[query.locale]
    const zip = query.format === 'zip' || what === 'all'
    const audit = (rows: number, fileCount: number) =>
      writeAudit(pool, c, {
        projectId: project.id,
        entityType: 'project',
        entityId: project.id,
        action: 'EXPORT',
        newValues: {
          what,
          format: zip ? 'zip' : 'xlsx',
          filters: { cycle: query.cycle, module: query.module, case: query.case, uat: query.uat },
          rows,
          files: fileCount,
        },
      })

    if (what === 'scenarios' || what === 'results' || what === 'bugs') {
      const built =
        what === 'scenarios'
          ? await scenarioSheet(pool, project, query, zip)
          : what === 'results'
            ? await resultSheet(pool, project, query, zip)
            : await bugSheet(pool, project, query, zip)
      const sheets = [built.sheet, about(project, query.locale, built.sheet.name, by)]
      const name = transferFileName(project.code, labels[what] ?? what, zip ? 'zip' : 'xlsx')
      await audit(built.count, zip ? built.files.length : 0)
      if (!zip) return xlsxResponse(c, name, sheets)
      return zipResponse(c, name, [
        workbookSource(`${built.sheet.name}.xlsx`, sheets),
        ...fileSources(files.storage, built.files),
      ])
    }

    if (what === 'devitems') {
      const built = await devItemSheet(pool, project, query.locale)
      const sheets = [built.sheet, about(project, query.locale, built.sheet.name, by)]
      await audit(built.count, 0)
      return xlsxResponse(
        c,
        transferFileName(project.code, labels.devitems ?? what, 'xlsx'),
        sheets,
      )
    }

    if (what === 'uat') {
      if (!query.uat) {
        throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
          { field: 'uat', message: 'Choose a UAT' },
        ])
      }
      const uat = await loadUat(pool, project.id, query.uat)
      const people = await uatSheets(pool, String(uat.id), query.locale)
      const results = await resultSheet(pool, project, { ...query, uat: String(uat.id) }, zip)
      const sheets = [
        ...people.sheets,
        results.sheet,
        about(project, query.locale, `UAT ${uat.name}`, by),
      ]
      const name = transferFileName(project.code, `uat-${uat.name}`, zip ? 'zip' : 'xlsx')
      await audit(people.count + results.count, zip ? results.files.length : 0)
      if (!zip) return xlsxResponse(c, name, sheets)
      return zipResponse(c, name, [
        workbookSource(`${zipSafeName(`UAT ${uat.name}`)}.xlsx`, sheets),
        ...fileSources(files.storage, results.files),
      ])
    }

    if (what === 'all') {
      const all = { ...query, cycle: undefined, module: undefined, case: undefined, uat: undefined }
      const [scenarios, results, bugs, development] = [
        await scenarioSheet(pool, project, all, true),
        await resultSheet(pool, project, all, true),
        await bugSheet(pool, project, all, true),
        await devItemSheet(pool, project, query.locale),
      ]
      const uats = await select<{ id: string; name: string }>(
        pool,
        "SELECT id, name FROM test_runs WHERE project_id = ? AND run_kind = 'UAT' ORDER BY starts_at, id",
        [project.id],
      )
      const sources: ZipSource[] = [
        {
          name: query.locale === 'en' ? 'README.txt' : 'BACA-SAYA.txt',
          load: async () => new TextEncoder().encode(README[query.locale](project)),
          compress: true,
        },
        workbookSource(`${scenarios.sheet.name}.xlsx`, [
          scenarios.sheet,
          about(project, query.locale, scenarios.sheet.name, by),
        ]),
        workbookSource(`${results.sheet.name}.xlsx`, [
          results.sheet,
          about(project, query.locale, results.sheet.name, by),
        ]),
        workbookSource(`${bugs.sheet.name}.xlsx`, [
          bugs.sheet,
          about(project, query.locale, bugs.sheet.name, by),
        ]),
        workbookSource(`${development.sheet.name}.xlsx`, [
          development.sheet,
          about(project, query.locale, development.sheet.name, by),
        ]),
      ]
      for (const uat of uats) {
        const people = await uatSheets(pool, String(uat.id), query.locale)
        const own = await resultSheet(pool, project, { ...all, uat: String(uat.id) }, true)
        sources.push(
          workbookSource(`UAT/${zipSafeName(uat.name)}.xlsx`, [
            ...people.sheets,
            own.sheet,
            about(project, query.locale, `UAT ${uat.name}`, by),
          ]),
        )
      }
      const listed = [...scenarios.files, ...results.files, ...bugs.files]
      await audit(scenarios.count + results.count + bugs.count + development.count, listed.length)
      return zipResponse(c, transferFileName(project.code, labels.all ?? 'all', 'zip'), [
        ...sources,
        ...fileSources(files.storage, listed),
      ])
    }

    throw new AppError(404, 'NOT_FOUND', 'Not found.')
  })

  const kindOf = (c: Context<AppEnv>): ProjectKind => {
    const kind = c.req.param('kind') as ProjectKind
    if (!PROJECT_KINDS.includes(kind)) throw new AppError(404, 'NOT_FOUND', 'Not found.')
    return kind
  }

  const optionsOf = (kind: ProjectKind, raw: Record<string, unknown>) => {
    if (kind === 'scenarios') {
      const parsed = parseWith(scenarioImportOptionsSchema, raw)
      const module = typeof raw.module === 'string' ? raw.module.trim().toUpperCase() : undefined
      return { ...parsed, ...(module ? { module } : {}) }
    }
    if (kind === 'results') return parseWith(resultImportOptionsSchema, raw)
    if (kind === 'uat') {
      const uat = typeof raw.uat === 'string' && /^\d{1,20}$/.test(raw.uat) ? raw.uat : null
      if (!uat) {
        throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
          { field: 'uat', message: 'Choose a UAT' },
        ])
      }
      return { uat }
    }
    return {}
  }

  const contextOf = (
    c: Context<AppEnv>,
    source: ReturnType<typeof readImportSource>,
  ): ImportContext => {
    const project = c.get('project')
    const userId = c.get('auth')?.userId as string
    return {
      pool,
      c,
      project,
      userId,
      source,
      files: new ImportFiles(pool, files, project, userId, source),
    }
  }

  async function plan(kind: ProjectKind, ctx: ImportContext, options: Record<string, unknown>) {
    if (kind === 'scenarios') {
      return planScenarios(ctx, options as { cycle: string; module?: string })
    }
    if (kind === 'results') {
      return planResults(ctx, options as { destination: 'ROUTINE' | 'NEW_UAT' })
    }
    if (kind === 'bugs') return planBugs(ctx)
    if (kind === 'devitems') return planDevItems(ctx)
    return planUat(pool, ctx.project, String((options as { uat?: string }).uat), ctx.source)
  }

  routes.post('/import/:kind/preview', requirePermission('import.manage'), async (c) => {
    const kind = kindOf(c)
    const options = optionsOf(kind, queryOf(c.req.query()))
    const upload = await receiveSource(c, files, TRANSFER_LIMITS.zipBytes)
    try {
      let source: ReturnType<typeof readImportSource>
      try {
        source = readImportSource(await readFile(upload.path), upload.filename)
      } catch (error) {
        if (error instanceof SourceError) throw invalidFile(error.message)
        throw error
      }
      let planned: Awaited<ReturnType<typeof plan>>
      try {
        planned = await plan(kind, contextOf(c, source), options)
      } catch (error) {
        if (error instanceof SourceError) throw invalidFile(error.message)
        throw error
      }
      const token = await staging.put(
        {
          kind,
          projectId: c.get('project').id,
          userId: c.get('auth')?.userId as string,
          filename: upload.filename,
          format: source.format,
        },
        upload.path,
      )
      return c.json(previewOf(kind, token, upload.filename, planned as Plan<unknown>))
    } finally {
      await rm(upload.path, { force: true })
    }
  })

  routes.post('/import/:kind/apply', requirePermission('import.manage'), async (c) => {
    const kind = kindOf(c)
    const body = await parseBody(c, transferApplySchema)
    const options = optionsOf(kind, body.options)
    const project = c.get('project')
    const userId = c.get('auth')?.userId as string
    const owner = { projectId: String(project.id), userId }
    // Pressed again while this upload is still being applied: follow the same job.
    const already = jobs.running(owner, body.token)
    if (already) return c.json(already, 202)
    const staged = await staging.take(body.token, { kind, projectId: project.id, userId })
    if (!staged) {
      throw new AppError(409, 'CONFLICT', 'Upload the file again.', [
        { field: 'token', message: 'EXPIRED' },
      ])
    }
    const source = readImportSource(staged.bytes, staged.meta.filename)
    const ctx = contextOf(c, source)
    const work = async (progress: ImportProgress): Promise<TransferOutcome> => {
      let counts: TransferOutcome['counts']
      if (kind === 'uat') {
        const uatId = String((options as { uat?: string }).uat)
        const planned = await planUat(pool, project, uatId, source)
        progress.total = planned.rows.length
        await applyUat(pool, c, project, uatId, planned.rows)
        progress.done = planned.rows.length
        counts = emptyTransferCounts()
        for (const row of planned.rows) counts[row.action] += 1
      } else if (kind === 'scenarios') {
        const planned = await planScenarios(ctx, options as { cycle: string; module?: string })
        counts = await applyRows(planned.rows, (row) => applyScenario(ctx, row), progress)
      } else if (kind === 'results') {
        const resultOptions = options as { destination: 'ROUTINE' | 'NEW_UAT'; uat_name?: string }
        const planned = await planResults(ctx, resultOptions)
        const uats =
          resultOptions.destination === 'NEW_UAT'
            ? new ImportedUats(ctx, resultOptions.uat_name ?? staged.meta.filename)
            : null
        counts = await applyRows(planned.rows, (row) => applyResult(ctx, row, uats), progress)
        await uats?.finish()
      } else if (kind === 'devitems') {
        const planned = await planDevItems(ctx)
        counts = await applyRows(planned.rows, (row) => applyDevItem(ctx, row), progress)
      } else {
        const planned = await planBugs(ctx)
        counts = await applyRows(planned.rows, (row) => applyBug(ctx, row), progress)
      }
      const outcome: TransferOutcome = {
        kind,
        counts,
        files: {
          linked: ctx.files.linked,
          uploaded: ctx.files.uploaded,
          missing: ctx.files.missing,
        },
      }
      await writeAudit(pool, c, {
        projectId: project.id,
        entityType: 'project',
        entityId: project.id,
        action: 'IMPORT',
        newValues: { what: kind, filename: staged.meta.filename, ...outcome },
      })
      await staging.remove(body.token)
      return outcome
    }
    const answer = await jobs.run(owner, body.token, work)
    return 'outcome' in answer ? c.json(answer.outcome) : c.json(answer.job, 202)
  })

  /** How far a "Terapkan" that went on in the background is, for the person who started it. */
  routes.get('/import/jobs/:job', requirePermission('import.manage'), (c) => {
    const job = jobs.get(c.req.param('job'), {
      projectId: String(c.get('project').id),
      userId: c.get('auth')?.userId as string,
    })
    if (!job) throw new AppError(404, 'NOT_FOUND', 'This import is not running anymore.')
    return c.json(job)
  })

  return routes
}

/** The website's accounts as a sheet and back (Super Admin only, ADR 0022). */
export function adminTransferRoutes(pool: Pool, files: FileService, staging: ImportStaging) {
  const routes = new Hono<AppEnv>()

  routes.get('/transfer/export/accounts', async (c) => {
    requireSuperAdmin(c)
    const query = parseWith(exportQuerySchema, queryOf(c.req.query()))
    const locale = query.locale
    const rows = await select<{
      id: string
      display_name: string
      email: string
      is_active: number
      has_password: number
      role: string | null
      last_login: Date | null
    }>(
      pool,
      `SELECT u.id, u.display_name, u.email, u.is_active, u.password_hash IS NOT NULL AS has_password,
              (SELECT r.role_code FROM user_system_roles r
                WHERE r.user_id = u.id AND r.role_code IN ('SUPER_ADMIN', 'ADMIN')
                ORDER BY r.role_code = 'SUPER_ADMIN' DESC LIMIT 1) AS role,
              (SELECT MAX(s.created_at) FROM user_sessions s WHERE s.user_id = u.id) AS last_login
         FROM users u WHERE u.auth_provider <> 'WORKSHOP' AND u.deleted_at IS NULL
        ORDER BY u.display_name`,
    )
    const projects = await select<{ user_id: string; project_code: string; name: string }>(
      pool,
      `SELECT pm.user_id, p.project_code, p.name FROM project_members pm
         JOIN projects p ON p.id = pm.project_id ORDER BY p.project_code`,
    )
    const roleLabel = (role: string | null) =>
      role === 'SUPER_ADMIN'
        ? 'Super Admin'
        : role === 'ADMIN'
          ? 'Admin'
          : locale === 'en'
            ? 'User'
            : 'Pengguna'
    const statusLabel = (row: (typeof rows)[number]) =>
      Number(row.is_active) !== 1
        ? locale === 'en'
          ? 'Deactivated'
          : 'Nonaktif'
        : Number(row.has_password) === 1
          ? locale === 'en'
            ? 'Active'
            : 'Aktif'
          : locale === 'en'
            ? 'Not activated yet'
            : 'Belum aktif'
    const records: TransferRecord<AccountKey>[] = rows.map((row) => ({
      name: row.display_name,
      email: row.email,
      role: roleLabel(row.role),
      status: statusLabel(row),
      projects: projects
        .filter((p) => String(p.user_id) === String(row.id))
        .map((p) => `${p.project_code} - ${p.name}`),
      last_login: iso(row.last_login),
    }))
    const by = await downloaderName(pool, c)
    const site = { id: '0', code: 'TestBoard', name: 'TestBoard Pasker ID' }
    const sheets = [
      transferSheet(TRANSFER_SHEETS.accounts, ACCOUNT_COLUMNS, records, locale),
      about(site, locale, TRANSFER_SHEETS.accounts[locale], by),
    ]
    await writeAudit(pool, c, {
      projectId: null,
      entityType: 'user',
      entityId: '0',
      action: 'EXPORT',
      newValues: { what: 'accounts', rows: records.length },
    })
    return xlsxResponse(
      c,
      transferFileName('TestBoard', LABELS[locale].accounts ?? 'accounts', 'xlsx'),
      sheets,
    )
  })

  routes.post('/transfer/import/accounts/preview', async (c) => {
    requireSuperAdmin(c)
    const upload = await receiveSource(c, files)
    try {
      let source: ReturnType<typeof readImportSource>
      let planned: Awaited<ReturnType<typeof planAccounts>>
      try {
        source = readImportSource(await readFile(upload.path), upload.filename)
        planned = await planAccounts(pool, source)
      } catch (error) {
        if (error instanceof SourceError) throw invalidFile(error.message)
        throw error
      }
      const token = await staging.put(
        {
          kind: 'accounts',
          projectId: null,
          userId: c.get('auth')?.userId as string,
          filename: upload.filename,
          format: source.format,
        },
        upload.path,
      )
      return c.json(previewOf('accounts', token, upload.filename, planned))
    } finally {
      await rm(upload.path, { force: true })
    }
  })

  routes.post('/transfer/import/accounts/apply', async (c) => {
    const actor = requireSuperAdmin(c)
    const body = await parseBody(c, transferApplySchema)
    const staged = await staging.take(body.token, {
      kind: 'accounts',
      projectId: null,
      userId: actor.userId,
    })
    if (!staged) {
      throw new AppError(409, 'CONFLICT', 'Upload the file again.', [
        { field: 'token', message: 'EXPIRED' },
      ])
    }
    const planned = await planAccounts(pool, readImportSource(staged.bytes, staged.meta.filename))
    const counts = await applyRows(planned.rows, (row) => applyAccount(pool, c, actor.userId, row))
    const outcome: TransferOutcome = {
      kind: 'accounts',
      counts,
      files: { linked: 0, uploaded: 0, missing: 0 },
    }
    await writeAudit(pool, c, {
      projectId: null,
      entityType: 'user',
      entityId: '0',
      action: 'IMPORT',
      newValues: { what: 'accounts', filename: staged.meta.filename, counts },
    })
    await staging.remove(body.token)
    return c.json(outcome)
  })

  return routes
}
