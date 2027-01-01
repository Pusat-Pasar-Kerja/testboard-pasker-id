import {
  API_BASE_PATH,
  PUBLIC_SITE_SETTING_KEYS,
  REQUEST_ID_HEADER,
  type PublicSiteSettings,
  type SiteSettings,
} from '@testboard/shared'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { logger } from 'hono/logger'
import { requestId } from 'hono/request-id'
import { secureHeaders } from 'hono/secure-headers'
import type { Pool } from 'mysql2/promise'
import { csrfMiddleware, sessionMiddleware } from './auth/middleware.js'
import type { AppConfig } from './config/env.js'
import type { DatabaseHealth } from './db/pool.js'
import {
  AppError,
  consoleErrorLogger,
  createErrorHandler,
  errorBody,
  type ErrorLogger,
} from './lib/errors.js'
import { createFileService, type FileService } from './files/pipeline.js'
import { ImportStore } from './imports/analyze.js'
import { ImportJobs } from './transfer/jobs.js'
import { ImportStaging } from './transfer/staging.js'
import { readAppVersion } from './lib/version.js'
import { taskRoutes } from './routes/tasks.js'
import { createSettingsService, type SettingsService } from './settings/service.js'
import { adminRoutes } from './routes/admin.js'
import { adminBulkRoutes } from './routes/bulk.js'
import { authRoutes } from './routes/auth.js'
import { healthRoutes } from './routes/health.js'
import { projectRoutes } from './routes/projects.js'
import { publicRoutes } from './routes/public.js'
import { recoveryAdminRoutes, recoveryPublicRoutes } from './routes/recovery.js'
import { privacyRoutes } from './routes/privacy.js'
import { adminTransferRoutes } from './routes/transfer.js'
import { shareRoutes } from './routes/uat-event.js'
import { shortLinkRoutes } from './routes/short-links.js'
import { workshopRoutes } from './routes/workshop.js'
import type { AppEnv } from './types.js'

export interface AppDeps {
  config: AppConfig
  /** Database pool; without it only /health is served (other routes answer 503). */
  pool?: Pool | null
  version?: string
  logError?: ErrorLogger
  /** Database probe; omitted when no database is configured. */
  checkDatabase?: () => Promise<DatabaseHealth>
  /** Evidence storage + processing; created from config when omitted. */
  files?: FileService
  /** Website settings (Super Admin); created from config when omitted. */
  settings?: SettingsService
  /**
   * How long "Terapkan" of an import waits before it goes on in the background (v1.12.1);
   * 20 seconds when omitted, 0 sends every import to the background (tests).
   */
  importWaitMs?: number
}

function publicSettings(all: SiteSettings): PublicSiteSettings {
  return Object.fromEntries(
    PUBLIC_SITE_SETTING_KEYS.map((key) => [key, all[key]]),
  ) as PublicSiteSettings
}

const UPLOAD_PATH =
  /(\/projects\/[^/]+\/(files|imports|transfer\/import\/[a-z]+\/preview|uats\/\d+\/share\/image)|\/workshop\/files|\/public\/projects\/[^/]+\/report-files|\/admin\/transfer\/import\/accounts\/preview)\/?$/

/** What a workshop table card may reach: Mode Mudah, the public pages and its own session. */
const TABLE_ALLOWED =
  /\/api\/v1\/(workshop|public)(\/|$)|\/api\/v1\/(auth\/(me|logout)|settings\/public|health)$/

export function createApp({
  config,
  pool = null,
  version = readAppVersion(),
  logError = consoleErrorLogger,
  checkDatabase = async () => 'not_configured',
  files,
  settings = createSettingsService(pool, config),
  importWaitMs,
}: AppDeps) {
  const app = new Hono<AppEnv>()

  // Correlation id: reuses a safe incoming X-Request-Id or generates one; echoed in the response.
  app.use('*', requestId({ headerName: REQUEST_ID_HEADER }))
  app.use('*', secureHeaders())
  if (config.logRequests) app.use('*', logger())

  const api = new Hono<AppEnv>()
  api.route('/health', healthRoutes(version, checkDatabase))

  if (pool) {
    const fileService =
      files ??
      createFileService(pool, config, {
        logError: (error) => logError(undefined, error),
      })
    // JSON APIs never need large bodies. Evidence uploads stream to disk with their own
    // per-file and per-request limits (routes/files.ts).
    const jsonLimit = bodyLimit({ maxSize: 1024 * 1024 })
    api.use('*', (c, next) =>
      c.req.method === 'POST' && UPLOAD_PATH.test(c.req.path) ? next() : jsonLimit(c, next),
    )
    api.use('*', sessionMiddleware(pool, config, settings))
    api.use('*', csrfMiddleware(config))
    // A table card (Mode Workshop) is never a project member or a staff account.
    api.use('*', async (c, next) => {
      if (c.get('auth')?.accountKind === 'TABLE' && !TABLE_ALLOWED.test(c.req.path)) {
        throw new AppError(404, 'NOT_FOUND', 'Not found.')
      }
      await next()
    })
    api.use('*', async (c, next) => {
      await next()
      // Authenticated API responses are private and must never be cached by proxies.
      c.header('Cache-Control', 'no-store')
    })
    // Public: site name, banner, default language and support contact (login page).
    api.get('/settings/public', async (c) => c.json(publicSettings(await settings.get())))
    api.route('/', authRoutes(pool, config, settings))
    api.route('/', taskRoutes(pool))
    api.route('/public/share', shareRoutes(pool, fileService, config, settings))
    api.route('/public/s', shortLinkRoutes(pool, fileService, config, settings))
    api.route('/public', publicRoutes(pool, fileService))
    api.route('/workshop', workshopRoutes(pool, config, settings, fileService))
    api.route('/', recoveryPublicRoutes(pool))
    const staging = new ImportStaging(config.storageDir)
    api.route(
      '/',
      projectRoutes(
        pool,
        fileService,
        new ImportStore(config.storageDir),
        settings,
        staging,
        new ImportJobs(importWaitMs),
      ),
    )
    api.route('/admin', adminTransferRoutes(pool, fileService, staging))
    api.route('/admin', privacyRoutes(pool))
    api.route('/admin', adminRoutes(pool, settings, fileService))
    api.route('/admin/bulk', adminBulkRoutes(pool, fileService))
    api.route('/admin', recoveryAdminRoutes(pool, settings))
  } else {
    api.all('*', () => {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.')
    })
  }

  app.route(API_BASE_PATH, api)

  app.notFound((c) => c.json(errorBody(c, 'NOT_FOUND'), 404))
  app.onError(createErrorHandler(logError))

  return app
}

export type App = ReturnType<typeof createApp>
