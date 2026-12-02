import {
  formatWib,
  longDateId,
  SHARE_IMAGE,
  shortCodeOf,
  type ShortLinkProblem,
  type ShortLinkTargetDto,
} from '@testboard/shared'
import { Hono, type Context } from 'hono'
import type { Pool } from 'mysql2/promise'
import { readFile } from 'node:fs/promises'
import { clientIp } from '../auth/sessions.js'
import type { AppConfig } from '../config/env.js'
import { iso, selectOne } from '../db/tx.js'
import type { FileService } from '../files/pipeline.js'
import { shortLinkByCode, type ShortLinkRow } from '../links/short-links.js'
import { AppError } from '../lib/errors.js'
import type { SettingsService } from '../settings/service.js'
import type { AppEnv } from '../types.js'
import { readBugReporting } from './bug-reporting.js'

// ------------------------------------------------------------------------- preview pages

export const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** The website's path as Apache passes it ("/testboard/"); only plain path characters. */
export function basePathOf(value: string | undefined): string {
  const base = value ?? '/'
  return /^\/(?:[A-Za-z0-9_-]+\/)*$/.test(base) ? base : '/'
}

/** A small page with preview tags for chat apps, which sends people straight on. */
export function previewHtml(page: {
  site: string
  title: string
  description: string
  canonical: string
  url: string
  image: string
  target: string
}): string {
  const e = escapeHtml
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(`${page.title} · ${page.site}`)}</title>
<meta name="description" content="${e(page.description)}">
<link rel="canonical" href="${e(page.canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${e(page.site)}">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="${e(page.title)}">
<meta property="og:description" content="${e(page.description)}">
<meta property="og:url" content="${e(page.url)}">
<meta property="og:image" content="${e(page.image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${SHARE_IMAGE.width}">
<meta property="og:image:height" content="${SHARE_IMAGE.height}">
<meta property="og:image:alt" content="${e(page.title)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${e(page.target)}">
</head>
<body><p><a href="${e(page.target)}">${e(page.title)}</a></p></body>
</html>
`
}

/** Straight on, without preview tags (table cards, file links). */
export const forwardHtml = (site: string, target: string) =>
  `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(site)}</title><meta http-equiv="refresh" content="0;url=${escapeHtml(target)}"></head><body><p><a href="${escapeHtml(target)}">${escapeHtml(site)}</a></p></body></html>`

/** "2 Desember 2026", or "1 Desember 2026 s.d. 3 Desember 2026" (days in WIB). */
export function periodText(startsAt: Date | null, endsAt: Date | null): string {
  const from = formatWib(iso(startsAt), false)
  const to = formatWib(iso(endsAt), false)
  if (from && to && from !== to) return `${longDateId(from)} s.d. ${longDateId(to)}`
  const day = from || to
  return day ? longDateId(day) : ''
}

export interface UatPreviewRow {
  id: string
  name: string
  is_public: number
  share_image_file_id: string | null
  starts_at: Date | null
  ends_at: Date | null
  phase: string | null
  project_name: string
}

export const UAT_PREVIEW_SELECT = `SELECT r.id, r.name, r.is_public, r.share_image_file_id,
            r.starts_at, r.ends_at, c.title AS phase, p.name AS project_name
       FROM test_runs r
       JOIN projects p ON p.id = r.project_id
       LEFT JOIN test_cycles c ON c.id = r.cycle_id`

// ------------------------------------------------------------------------- resolving

/** Guessing codes is slowed down: an address that keeps missing is told to wait. */
const MISS_LIMIT = 40
const MISS_WINDOW_MS = 10 * 60_000
const misses = new Map<string, { count: number; since: number }>()

function tooManyMisses(ip: string | null): boolean {
  const entry = misses.get(ip ?? '-')
  return Boolean(entry && Date.now() - entry.since < MISS_WINDOW_MS && entry.count >= MISS_LIMIT)
}

function countMiss(ip: string | null) {
  const key = ip ?? '-'
  const entry = misses.get(key)
  if (!entry || Date.now() - entry.since >= MISS_WINDOW_MS) {
    misses.set(key, { count: 1, since: Date.now() })
    if (misses.size > 5000) misses.clear()
  } else entry.count += 1
}

interface Resolved {
  link: ShortLinkRow
  target: ShortLinkTargetDto
  uat?: UatPreviewRow
  project?: { code: string; name: string }
}

class LinkProblem extends Error {
  constructor(readonly problem: ShortLinkProblem) {
    super(problem)
  }
}

async function resolve(pool: Pool, rawCode: string): Promise<Resolved> {
  const code = shortCodeOf(rawCode)
  const link = code ? await shortLinkByCode(pool, code) : null
  if (!link) throw new LinkProblem('NOT_FOUND')
  const project = await selectOne<{ project_code: string; name: string; is_archived: number }>(
    pool,
    'SELECT project_code, name, is_archived FROM projects WHERE id = ?',
    [link.project_id],
  )
  if (!project) throw new LinkProblem('NOT_FOUND')
  const projectRef = { code: project.project_code, name: project.name }

  if (link.kind === 'UAT') {
    const uat = await selectOne<UatPreviewRow>(
      pool,
      `${UAT_PREVIEW_SELECT} WHERE r.id = ? AND r.run_kind = 'UAT'`,
      [link.target_id],
    )
    if (!uat) throw new LinkProblem('NOT_FOUND')
    if (Number(uat.is_public) !== 1 || Number(project.is_archived) === 1) {
      throw new LinkProblem('NOT_PUBLIC')
    }
    return { link, uat, project: projectRef, target: { kind: 'UAT', path: `publik/uat/${uat.id}` } }
  }
  if (link.kind === 'BUGS') {
    const settings = await readBugReporting(pool, String(link.project_id))
    if (!settings.is_public || Number(project.is_archived) === 1)
      throw new LinkProblem('NOT_PUBLIC')
    return {
      link,
      project: projectRef,
      target: { kind: 'BUGS', path: `publik/masalah/${encodeURIComponent(project.project_code)}` },
    }
  }
  if (link.kind === 'TABLE') {
    // A card works only while its code is the one printed, it is not blocked, and in time.
    const table = await selectOne<{ access_code: string }>(
      pool,
      `SELECT access_code FROM workshop_tables
        WHERE id = ? AND run_id IS NOT NULL AND revoked_at IS NULL
          AND valid_until > UTC_TIMESTAMP(3)
          AND (valid_from IS NULL OR valid_from <= UTC_TIMESTAMP(3))`,
      [link.target_id],
    )
    if (!table || table.access_code !== link.target_key) throw new LinkProblem('CARD_INVALID')
    return {
      link,
      project: projectRef,
      target: { kind: 'TABLE', path: `meja#${table.access_code}` },
    }
  }
  // A file link opens the file page, which asks for sign-in and project access itself.
  return {
    link,
    project: projectRef,
    target: {
      kind: 'FILE',
      path: `projects/${encodeURIComponent(project.project_code)}/berkas/${link.target_id}`,
    },
  }
}

/**
 * Short links <site>/testboard/K7QM (ADR 0026). Apache sends the upper-case form here, so chat
 * apps see the preview of a UAT or Bug Reporting; the website asks /target for any spelling.
 */
export function shortLinkRoutes(
  pool: Pool,
  files: FileService,
  config: AppConfig,
  settings: SettingsService,
) {
  const routes = new Hono<AppEnv>()
  const origin = (c: Context<AppEnv>) =>
    (config.allowedOrigins[0] ?? new URL(c.req.url).origin).replace(/\/$/, '')

  const attempt = async (c: Context<AppEnv>): Promise<Resolved> => {
    const ip = clientIp(c)
    if (tooManyMisses(ip)) throw new AppError(429, 'RATE_LIMITED', 'Too many attempts.')
    try {
      return await resolve(pool, c.req.param('code') ?? '')
    } catch (error) {
      if (error instanceof LinkProblem) countMiss(ip)
      throw error
    }
  }

  routes.get('/:code/target', async (c) => {
    try {
      return c.json((await attempt(c)).target)
    } catch (error) {
      if (!(error instanceof LinkProblem)) throw error
      throw new AppError(404, 'NOT_FOUND', 'Not found.', [
        { field: 'code', message: error.problem },
      ])
    }
  })

  routes.get('/:code/image.jpg', async (c) => {
    const found = await attempt(c).catch(() => null)
    const fileId = found?.uat?.share_image_file_id
    if (!fileId) throw new AppError(404, 'NOT_FOUND', 'Not found.')
    const file = await selectOne<{ object_key: string }>(
      pool,
      `SELECT object_key FROM file_objects
        WHERE id = ? AND deleted_at IS NULL AND processing_status = 'READY'`,
      [fileId],
    )
    if (!file) throw new AppError(404, 'NOT_FOUND', 'Not found.')
    const bytes = await readFile(files.storage.pathOf(file.object_key))
    c.header('Content-Type', 'image/jpeg')
    c.header('Content-Length', String(bytes.length))
    c.header('Cache-Control', 'public, max-age=3600')
    return c.body(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    )
  })

  routes.get('/:code', async (c) => {
    const base = basePathOf(c.req.query('base'))
    const site = (await settings.get())['site.name']
    const home = origin(c)
    c.header('Content-Type', 'text/html; charset=utf-8')
    let found: Resolved
    try {
      found = await attempt(c)
    } catch (error) {
      if (!(error instanceof LinkProblem)) throw error
      // The website explains what is wrong (an old card, a closed page) in the reader's
      // language; the lower-case address reaches the website instead of coming back here.
      const code = (c.req.param('code') ?? '').replace(/[^A-Za-z0-9]/g, '').toLowerCase()
      return c.html(forwardHtml(site, `${base}${code}`), 404)
    }
    const { link, target, uat, project } = found
    const url = `${home}${base}${link.code}`
    const to = `${base}${target.path}`
    if (uat) {
      return c.html(
        previewHtml({
          site,
          title: uat.name,
          description: [uat.phase, periodText(uat.starts_at, uat.ends_at), uat.project_name]
            .filter(Boolean)
            .join(' · '),
          canonical: `${home}${base}publik/uat/${uat.id}`,
          url,
          image: uat.share_image_file_id
            ? `${home}${base}api/v1/public/s/${link.code}/image.jpg`
            : `${home}${base}og-image.jpg`,
          target: to,
        }),
      )
    }
    if (target.kind === 'BUGS' && project) {
      return c.html(
        previewHtml({
          site,
          title: `Laporan Masalah · ${project.name}`,
          description: `Daftar masalah ${project.name} dan formulir untuk melaporkan masalah baru.`,
          canonical: `${home}${to}`,
          url,
          image: `${home}${base}og-image.jpg`,
          target: to,
        }),
      )
    }
    return c.html(forwardHtml(site, to))
  })

  return routes
}
