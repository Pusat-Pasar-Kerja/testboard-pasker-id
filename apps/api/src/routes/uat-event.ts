import {
  DEFECT_SEVERITIES,
  formatWib,
  longDateId,
  OPEN_DEFECT_STATUSES,
  SHARE_CODE_ALPHABET,
  SHARE_IMAGE,
  shareCodeSchema,
  uatMinutesSchema,
  type DefectSeverity,
  type UatMinutesDto,
  type UatShareDto,
} from '@testboard/shared'
import { Hono, type Context } from 'hono'
import type { Pool } from 'mysql2/promise'
import { randomInt } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import sharp from 'sharp'
import { requirePermission } from '../access/project-access.js'
import type { AppConfig } from '../config/env.js'
import { execute, insertedId, isDuplicateKey, iso, parseJson, select, selectOne } from '../db/tx.js'
import { stripJpegMetadata } from '../files/metadata.js'
import type { FileService } from '../files/pipeline.js'
import { sniff } from '../files/sniff.js'
import { BUCKET, STORAGE_BACKEND } from '../files/storage.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { idParam, parseBody } from '../lib/validation.js'
import type { SettingsService } from '../settings/service.js'
import type { AppEnv } from '../types.js'
import { loadUat, uatFeatures, uatTotals } from '../uat/service.js'
import { receiveSource } from './imports.js'
import { UAT_BUGS_WHERE } from './uats.js'

const freshCode = () =>
  Array.from(
    { length: 6 },
    () => SHARE_CODE_ALPHABET[randomInt(SHARE_CODE_ALPHABET.length)] ?? 'A',
  ).join('')

async function shareDto(pool: Pool, projectId: string, runId: string): Promise<UatShareDto> {
  const row = await selectOne<{
    share_code: string | null
    share_image_file_id: string | null
    is_public: number
    image_at: Date | null
  }>(
    pool,
    `SELECT r.share_code, r.share_image_file_id, r.is_public, f.uploaded_at AS image_at
       FROM test_runs r LEFT JOIN file_objects f ON f.id = r.share_image_file_id
      WHERE r.id = ? AND r.project_id = ?`,
    [runId, projectId],
  )
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  return {
    code: row.share_code,
    path: row.share_code ? `u/${row.share_code}` : null,
    image:
      row.share_image_file_id && row.image_at
        ? { file_id: String(row.share_image_file_id), updated_at: iso(row.image_at) as string }
        : null,
    is_public: Number(row.is_public) === 1,
  }
}

/**
 * Tools for a UAT event (ADR 0024), for the people who manage the project: the Berita Acara
 * fields and figures, and the short link with its preview picture.
 */
export function uatEventRoutes(pool: Pool, files: FileService) {
  const routes = new Hono<AppEnv>()

  async function minutesDto(c: Context<AppEnv>, runId: string): Promise<UatMinutesDto> {
    const project = c.get('project')
    const uat = await loadUat(pool, project.id, runId)
    const stored = await selectOne<{ minutes_json: unknown }>(
      pool,
      'SELECT minutes_json FROM test_runs WHERE id = ?',
      [uat.id],
    )
    const parsed = uatMinutesSchema.safeParse(parseJson(stored?.minutes_json) ?? {})
    const [features, totals, people, groups, bugs] = await Promise.all([
      uatFeatures(pool, String(uat.id), { includeHidden: true }),
      uatTotals(pool, String(uat.id)),
      selectOne<{ n: number }>(
        pool,
        'SELECT COUNT(*) AS n FROM workshop_table_members WHERE run_id = ?',
        [uat.id],
      ),
      selectOne<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM workshop_tables WHERE run_id = ?', [
        uat.id,
      ]),
      select<{ severity_code: DefectSeverity; status_code: string; n: number }>(
        pool,
        `SELECT d.severity_code, d.status_code, COUNT(*) AS n FROM defects d
          WHERE ${UAT_BUGS_WHERE} AND d.duplicate_of_id IS NULL
          GROUP BY d.severity_code, d.status_code`,
        [project.id, uat.id, uat.id],
      ),
    ])
    const bySeverity = Object.fromEntries(DEFECT_SEVERITIES.map((s) => [s, 0])) as Record<
      DefectSeverity,
      number
    >
    let open = 0
    let total = 0
    for (const row of bugs) {
      const n = Number(row.n)
      bySeverity[row.severity_code] = (bySeverity[row.severity_code] ?? 0) + n
      total += n
      if ((OPEN_DEFECT_STATUSES as readonly string[]).includes(row.status_code)) open += n
    }
    return {
      minutes: parsed.success ? parsed.data : uatMinutesSchema.parse({}),
      project: { code: project.code, name: project.name },
      uat: {
        id: String(uat.id),
        name: uat.name,
        phase: uat.cycle_title,
        status_code: uat.status_code,
        starts_at: iso(uat.starts_at),
        ends_at: iso(uat.ends_at),
      },
      participants: Number(people?.n ?? 0),
      groups: Number(groups?.n ?? 0),
      features: features.map((f) => ({
        module_code: f.module.module_code,
        name: f.module.name,
        counts: f.progress,
      })),
      totals,
      defects: { total, open, by_severity: bySeverity },
    }
  }

  routes.get('/:runId/minutes', requirePermission('run.write'), async (c) =>
    c.json(await minutesDto(c, idParam(c, 'runId'))),
  )

  routes.put('/:runId/minutes', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const runId = idParam(c, 'runId')
    const uat = await loadUat(pool, project.id, runId)
    const minutes = await parseBody(c, uatMinutesSchema)
    await execute(pool, 'UPDATE test_runs SET minutes_json = ? WHERE id = ?', [
      JSON.stringify(minutes),
      uat.id,
    ])
    await writeAudit(pool, c, {
      projectId: project.id,
      entityType: 'test_run',
      entityId: String(uat.id),
      action: 'UPDATE',
      newValues: { minutes: { number: minutes.number, signers: minutes.signers.length } },
    })
    return c.json(await minutesDto(c, String(uat.id)))
  })

  routes.get('/:runId/share', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const uat = await loadUat(pool, project.id, idParam(c, 'runId'))
    return c.json(await shareDto(pool, project.id, String(uat.id)))
  })

  /** The short link, made once and never changed (printed QR codes keep working). */
  routes.post('/:runId/share', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const uat = await loadUat(pool, project.id, idParam(c, 'runId'))
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        const result = await execute(
          pool,
          'UPDATE test_runs SET share_code = ? WHERE id = ? AND share_code IS NULL',
          [freshCode(), uat.id],
        )
        if (result.affectedRows > 0) {
          await writeAudit(pool, c, {
            projectId: project.id,
            entityType: 'test_run',
            entityId: String(uat.id),
            action: 'UPDATE',
            newValues: { share_link: 'created' },
          })
        }
        break
      } catch (error) {
        if (!isDuplicateKey(error)) throw error
      }
    }
    return c.json(await shareDto(pool, project.id, String(uat.id)))
  })

  /** The preview picture made in the browser: a 1200x630 JPEG, metadata removed. */
  routes.post('/:runId/share/image', requirePermission('run.write'), async (c) => {
    const project = c.get('project')
    const uat = await loadUat(pool, project.id, idParam(c, 'runId'))
    const upload = await receiveSource(c, files, SHARE_IMAGE.maxBytes)
    const invalid = (message: string) =>
      new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
        { field: 'file', message },
      ])
    try {
      const raw = await readFile(upload.path)
      if (sniff(raw.subarray(0, 64)) !== 'jpeg') throw invalid('NOT_JPEG')
      const meta = await sharp(raw)
        .metadata()
        .catch(() => null)
      if (meta?.width !== SHARE_IMAGE.width || meta.height !== SHARE_IMAGE.height) {
        throw invalid('WRONG_SIZE')
      }
      const bytes = stripJpegMetadata(raw)
      const key = files.storage.newKey(project.id, 'jpg')
      await files.storage.putBytes(key, bytes)
      const result = await execute(
        pool,
        `INSERT INTO file_objects (project_id, storage_backend, bucket_name, object_key,
                                   original_filename, original_mime, stored_mime, evidence_type,
                                   original_size_bytes, stored_size_bytes, processing_status,
                                   scan_status, width_px, height_px, uploaded_by, processed_at)
         VALUES (?, ?, ?, ?, ?, 'image/jpeg', 'image/jpeg', 'SCREENSHOT', ?, ?, 'READY', 'CLEAN', ?, ?, ?,
                 UTC_TIMESTAMP(3))`,
        [
          project.id,
          STORAGE_BACKEND,
          BUCKET,
          key,
          `pratinjau-uat-${uat.id}.jpg`,
          raw.length,
          bytes.length,
          SHARE_IMAGE.width,
          SHARE_IMAGE.height,
          c.get('auth')?.userId ?? null,
        ],
      )
      await execute(pool, 'UPDATE test_runs SET share_image_file_id = ? WHERE id = ?', [
        insertedId(result),
        uat.id,
      ])
      await writeAudit(pool, c, {
        projectId: project.id,
        entityType: 'test_run',
        entityId: String(uat.id),
        action: 'UPDATE',
        newValues: { share_image: 'updated' },
      })
      return c.json(await shareDto(pool, project.id, String(uat.id)))
    } finally {
      await rm(upload.path, { force: true })
    }
  })

  return routes
}

// ------------------------------------------------------------------------- public short link

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** The website's path as Apache passes it ("/testboard/"); only plain path characters. */
function basePathOf(value: string | undefined): string {
  const base = value ?? '/'
  return /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(base) ? base : '/'
}

interface ShareRow {
  id: string
  name: string
  is_public: number
  share_image_file_id: string | null
  starts_at: Date | null
  ends_at: Date | null
  phase: string | null
  project_name: string
}

async function shareTarget(pool: Pool, rawCode: string): Promise<ShareRow | null> {
  const code = rawCode.toUpperCase()
  if (!shareCodeSchema.safeParse(code).success) return null
  return selectOne<ShareRow>(
    pool,
    `SELECT r.id, r.name, r.is_public, r.share_image_file_id, r.starts_at, r.ends_at,
            c.title AS phase, p.name AS project_name
       FROM test_runs r
       JOIN projects p ON p.id = r.project_id
       LEFT JOIN test_cycles c ON c.id = r.cycle_id
      WHERE r.share_code = ? AND r.run_kind = 'UAT' AND p.is_archived = 0`,
    [code],
  )
}

/** "2 Desember 2026", or "1 Desember 2026 s.d. 3 Desember 2026" (days in WIB). */
const period = (row: ShareRow) => {
  const from = formatWib(iso(row.starts_at), false)
  const to = formatWib(iso(row.ends_at), false)
  if (from && to && from !== to) return `${longDateId(from)} s.d. ${longDateId(to)}`
  const day = from || to
  return day ? longDateId(day) : ''
}

/**
 * The short link /u/<code> (ADR 0024): a small page with the UAT's own preview tags for
 * chat apps, which sends people straight on to the public UAT page.
 */
export function shareRoutes(
  pool: Pool,
  files: FileService,
  config: AppConfig,
  settings: SettingsService,
) {
  const routes = new Hono<AppEnv>()

  const origin = (c: Context<AppEnv>) =>
    (config.allowedOrigins[0] ?? new URL(c.req.url).origin).replace(/\/$/, '')

  routes.get('/:code/target', async (c) => {
    const row = await shareTarget(pool, c.req.param('code'))
    if (!row || Number(row.is_public) !== 1) throw new AppError(404, 'NOT_FOUND', 'Not found.')
    return c.json({ uat_id: String(row.id) })
  })

  routes.get('/:code/image.jpg', async (c) => {
    const row = await shareTarget(pool, c.req.param('code'))
    if (!row || Number(row.is_public) !== 1 || !row.share_image_file_id) {
      throw new AppError(404, 'NOT_FOUND', 'Not found.')
    }
    const file = await selectOne<{ object_key: string }>(
      pool,
      `SELECT object_key FROM file_objects
        WHERE id = ? AND deleted_at IS NULL AND processing_status = 'READY'`,
      [row.share_image_file_id],
    )
    if (!file) throw new AppError(404, 'NOT_FOUND', 'Not found.')
    const bytes = await readFile(files.storage.pathOf(file.object_key))
    c.header('Content-Type', 'image/jpeg')
    c.header('Content-Length', String(bytes.length))
    return c.body(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    )
  })

  routes.get('/:code', async (c) => {
    const base = basePathOf(c.req.query('base'))
    const site = (await settings.get())['site.name']
    const row = await shareTarget(pool, c.req.param('code'))
    c.header('Content-Type', 'text/html; charset=utf-8')
    if (!row || Number(row.is_public) !== 1) {
      return c.html(
        `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(site)}</title><meta http-equiv="refresh" content="0;url=${escapeHtml(base)}publik"></head><body><p><a href="${escapeHtml(base)}publik">${escapeHtml(site)}</a></p></body></html>`,
        404,
      )
    }
    const code = c.req.param('code').toUpperCase()
    const home = origin(c)
    const target = `${base}publik/uat/${row.id}`
    const image = row.share_image_file_id
      ? `${home}${base}api/v1/public/share/${code}/image.jpg`
      : `${home}${base}og-image.jpg`
    const description = [row.phase, period(row), row.project_name].filter(Boolean).join(' · ')
    const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(`${row.name} · ${site}`)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(`${home}${target}`)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${escapeHtml(site)}">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="${escapeHtml(row.name)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(`${home}${base}u/${code}`)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${SHARE_IMAGE.width}">
<meta property="og:image:height" content="${SHARE_IMAGE.height}">
<meta property="og:image:alt" content="${escapeHtml(row.name)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${escapeHtml(target)}">
</head>
<body><p><a href="${escapeHtml(target)}">${escapeHtml(row.name)}</a></p></body>
</html>
`
    return c.html(html)
  })

  return routes
}
