#!/usr/bin/env node
/**
 * Pictures for the guide (Panduan). Every screen is photographed from demo mode, which holds
 * fictional data only, in Indonesian and in English, so the pictures follow the look of the
 * app whenever it changes. Run again after a change to a pictured screen:
 *
 *   npm run guide:screenshots              (all pictures)
 *   npm run guide:screenshots -- fase uat  (only these)
 *
 * The script builds the demo under /testboard/ into a temporary folder and opens it in a
 * headless Chrome or Edge at the website's own address. The script answers every request of
 * the page itself from that build and refuses all others, and the browser cannot look up any
 * other address, so nothing is fetched from the network or sent to the real website. Links
 * and QR codes in the pictures then read like the live ones instead of "localhost".
 *
 * Writes apps/web/public/panduan/{id,en}/<name>.webp and the sizes in
 * apps/web/src/components/guide/shots.gen.ts (the page keeps their space while loading).
 * Env: CHROME_PATH when the browser is not in a usual place.
 *
 * The browser runs with its own temporary profile; the script stops only the browser it
 * started and deletes only its own temporary folder.
 */
import { spawn, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const webDir = join(root, 'apps/web')
const ORIGIN = 'https://paskerid.kemnaker.go.id'
const BASE_PATH = '/testboard'
const outDir = join(webDir, 'public/panduan')
const manifestFile = join(webDir, 'src/components/guide/shots.gen.ts')
const LOCALES = ['id', 'en']
const P = '/projects/DEMO-KARIR'

/** Pictures taken side by side, each in a tab of its own. */
const TABS = 4

const DESKTOP = { width: 1280, height: 800, deviceScaleFactor: 1.5, mobile: false }
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }

/** A text in both languages: what to press, or what must be on screen. */
const words = (id, en) => ({ id, en })

/**
 * The pictures. `path` opens a page; `steps` then act inside it like a person would (links
 * are followed inside the page, so the demo keeps its state): `wait` for text, `follow` or
 * `click` by text, `followFirst` by selector, `focusFirst` to put the cursor in a field (a click
 * from a script does not), `type` into the focused field, `choose` an option by its text (`in` is
 * the list), `pause` in milliseconds, `go` to another page without loading again, so what the
 * steps before it saved in the demo stays. `then` opens another address made from the current
 * one; `ready` is text that must be on screen; `scroll` brings that text into view (to the
 * middle, or just under the page header with `scrollTo: 'top'`; a heading may carry its count in
 * brackets), looking inside `scrollIn` when the text is on the page more than once; `clip` keeps
 * only one element.
 */
const SHOTS = [
  {
    name: 'kartu-meja',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [{ follow: words('UAT Sprint 2', 'UAT Sprint 2'), in: 'main' }],
    then: (pathname) => pathname.replace(`${BASE_PATH}${P}/uat/`, '/cetak/kartu/DEMO-KARIR/'),
    ready: words('Meja 1', 'Meja 1'),
    clip: 'article',
  },
  {
    name: 'uat-kelompok',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [
      { follow: words('UAT Sprint 2', 'UAT Sprint 2'), in: 'main' },
      { click: words('Kelompok', 'Groups'), in: 'main' },
    ],
    ready: words('Cetak Semua Kartu', 'Print All Cards'),
  },
  {
    name: 'meja-kerja',
    view: PHONE,
    path: '/meja#246810',
    ready: words('Meja 1', 'Meja 1'),
  },
  {
    // A participant who is not in the list writes their own name (ADR 0033).
    name: 'meja-nama',
    view: PHONE,
    path: '/meja#246810',
    steps: [
      { wait: words('Meja 1', 'Meja 1') },
      { click: words('Nama Saya Belum Ada', 'My Name Is Not Here'), in: 'main' },
      { focusFirst: 'main input[autocomplete="name"]' },
      { type: 'Bu Tini' },
    ],
    ready: words('Pakai Nama Ini', 'Use This Name'),
    scroll: words('Siapa yang sedang mengisi?', 'Who is answering?'),
    scrollTo: 'top',
  },
  {
    name: 'meja-skenario',
    view: PHONE,
    path: '/meja#246810',
    steps: [{ wait: words('Meja 1', 'Meja 1') }, { followFirst: 'a[href*="/meja/kerja/fitur/"]' }],
    ready: words('Tidak Bisa Dicoba', 'Could Not Try'),
  },
  {
    name: 'meja-jawab',
    view: PHONE,
    path: '/meja#246810',
    steps: [
      { wait: words('Meja 1', 'Meja 1') },
      { followFirst: 'a[href*="/meja/kerja/fitur/"]' },
      { click: words('Bu Sri', 'Bu Sri'), in: 'main' },
      // A name without an email asks for one once (an example address; nothing leaves the demo).
      { wait: words('Email untuk Bu Sri', 'Email for Bu Sri') },
      { type: 'sri@contoh.go.id' },
      { click: words('Saya setuju', 'I agree') },
      { click: words('Simpan Email', 'Save Email') },
      { pause: 4500 },
    ],
    ready: words('Tidak Bisa Dicoba', 'Could Not Try'),
    scroll: words('Tidak Bisa Dicoba', 'Could Not Try'),
  },
  {
    name: 'jalankan',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [
      { follow: words('UAT Sprint 2', 'UAT Sprint 2'), in: 'main' },
      { click: words('Daftar Skenario', 'Scenario List') },
      { click: words('Lanjutkan Pengujian', 'Continue Testing') },
    ],
    ready: words('Tidak Sesuai', 'Not as Expected'),
  },
  {
    name: 'beranda-proyek',
    view: DESKTOP,
    path: `${P}/dashboard`,
    ready: words('Mulai di Sini', 'Start Here'),
  },
  {
    name: 'fase',
    view: DESKTOP,
    path: `${P}/fase`,
    steps: [{ follow: words('Siklus UAT 1 - 2026', 'Siklus UAT 1 - 2026'), in: 'main' }],
    ready: words('Autentikasi', 'Autentikasi'),
  },
  {
    name: 'foto-fase',
    view: DESKTOP,
    path: `${P}/fase`,
    steps: [{ follow: words('Siklus UAT 1 - 2026', 'Siklus UAT 1 - 2026'), in: 'main' }],
    ready: words('Lihat Semua Foto', 'View All Photos'),
    scroll: words('Foto Bukti', 'Evidence Photos'),
    scrollTo: 'top',
  },
  {
    name: 'foto-semua',
    view: DESKTOP,
    path: `${P}/evidence?usage=result`,
    ready: words('Pilih Semua di Halaman Ini', 'Select Everything on This Page'),
  },
  {
    name: 'uat',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [{ follow: words('UAT Sprint 2', 'UAT Sprint 2'), in: 'main' }],
    ready: words('Ringkasan', 'Overview'),
  },
  {
    name: 'unduh-impor',
    view: DESKTOP,
    path: `${P}/fase`,
    steps: [
      { follow: words('Siklus UAT 1 - 2026', 'Siklus UAT 1 - 2026'), in: 'main' },
      { wait: words('Autentikasi', 'Autentikasi') },
      { click: words('Unduh / Impor', 'Download / Import') },
    ],
    ready: words('Impor Skenario', 'Import Scenarios'),
  },
  {
    name: 'masalah',
    view: DESKTOP,
    path: `${P}/bugs`,
    ready: words('Bug Reporting', 'Bug Reporting'),
  },
  {
    // The demo keeps its report form closed, so an Admin opens it first; then the same visit
    // shows what the public sees.
    name: 'lapor-publik',
    view: PHONE,
    path: `${P}/bugs?tab=publik`,
    steps: [
      { click: words('Buka Formulir Lapor untuk Publik', 'Open the Report Form to the Public') },
      { click: words('Simpan Tampilan Publik', 'Save Public View') },
      { pause: 4500 },
      { go: '/publik/masalah/DEMO-KARIR' },
      { focusFirst: '#lapor input' },
      { type: words('Tombol daftar tidak bisa diklik', 'The sign-up button does nothing') },
      { focusFirst: '#lapor textarea' },
      {
        type: words(
          'Setelah tombol Daftar ditekan, tidak terjadi apa-apa.',
          'Nothing happens after pressing the Sign Up button.',
        ),
      },
      { choose: words('Tidak Tahu / Lainnya', "Don't Know / Other"), in: '#lapor select' },
      {
        focusFirst:
          '#lapor input[placeholder*="halaman daftar"], #lapor input[placeholder*="sign-up page"]',
      },
      { type: words('halaman daftar akun', 'the sign-up page') },
    ],
    ready: words('Bagian yang Bermasalah', 'Part with the Problem'),
    scroll: words('Laporkan Masalah', 'Report a Problem'),
    scrollTo: 'top',
    scrollIn: '#lapor',
  },
  {
    name: 'fitur-publik',
    view: DESKTOP,
    path: `${P}/bugs?tab=publik`,
    steps: [
      { click: words('Buka Formulir Lapor untuk Publik', 'Open the Report Form to the Public') },
    ],
    ready: words('Fitur yang Bisa Dipilih Publik', 'Features the Public Can Choose'),
    scroll: words('Sakelar Publik', 'Public Switch'),
    scrollTo: 'top',
  },
  {
    name: 'pengembangan',
    view: DESKTOP,
    path: `${P}/pengembangan`,
    ready: words('DEMO-DEV-010', 'DEMO-DEV-010'),
  },
  {
    name: 'pengembangan-tambah',
    view: DESKTOP,
    path: `${P}/pengembangan?baru=fitur`,
    ready: words('Terisi otomatis dari namanya', 'Filled in from the name'),
  },
  {
    // A Fitur with two progress rows (Fase 1 and Fase 2 of the workbook): its name, the link of
    // both rows since v1.12.1, opens the Fitur page with the progress box above the scenarios.
    name: 'pengembangan-fitur',
    view: DESKTOP,
    path: `${P}/pengembangan`,
    steps: [{ follow: words('Autentikasi', 'Autentikasi'), in: 'main' }],
    ready: words('Baris Sebelumnya', 'Earlier Rows'),
  },
  {
    name: 'pengembangan-fase',
    view: DESKTOP,
    path: `${P}/fase`,
    steps: [
      { follow: words('Siklus UAT 1 - 2026', 'Siklus UAT 1 - 2026'), in: 'main' },
      { wait: words('Autentikasi', 'Autentikasi') },
      { click: words('Masukkan Fitur', 'Add Features') },
    ],
    ready: words('Fitur dari Pengembangan', 'Features from Development'),
  },
  {
    name: 'pengembangan-publik',
    view: DESKTOP,
    path: '/publik',
    ready: words('Progres Pengembangan', 'Development Progress'),
    // The heading at the top, so the table under the tiles is in the picture too.
    scroll: words('Progres Pengembangan', 'Development Progress'),
    scrollTo: 'top',
  },
  {
    name: 'pengembangan-kolom',
    view: DESKTOP,
    path: `${P}/pengembangan`,
    steps: [{ click: words('Atur Kolom', 'Choose Columns') }],
    ready: words('Atur Kolom Tabel Publik', "Choose the Public Table's Columns"),
  },
  {
    name: 'publik',
    view: DESKTOP,
    path: '/publik',
    steps: [{ followFirst: 'a[href*="/publik/uat/"]' }],
    ready: words('UAT Sprint 2', 'UAT Sprint 2'),
  },
  {
    name: 'pengguna',
    view: DESKTOP,
    path: '/admin/users',
    ready: words('Demo Penguji 1', 'Demo Penguji 1'),
  },
  {
    // Banyak Sekaligus (ADR 0032): two UAT cards ticked, and the bar above the list names the
    // count with Ubah Sekaligus, Hapus Sekaligus and Batal Pilih.
    name: 'massal-pilih',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [
      { followFirst: 'main ul.grid > li:nth-child(1) input[type="checkbox"]' },
      { followFirst: 'main ul.grid > li:nth-child(2) input[type="checkbox"]' },
    ],
    ready: words('2 dipilih', '2 selected'),
  },
  {
    // Hapus Sekaligus checks first on the server and names what happens before anything goes.
    name: 'massal-hapus',
    view: DESKTOP,
    path: `${P}/uat`,
    steps: [
      { followFirst: 'main ul.grid > li:nth-child(1) input[type="checkbox"]' },
      { followFirst: 'main ul.grid > li:nth-child(2) input[type="checkbox"]' },
      { click: words('Hapus Sekaligus', 'Delete Selected'), in: 'main' },
    ],
    ready: words('akan dihapus.', 'will be deleted.'),
  },
  {
    // Tambah Banyak Sekaligus (ADR 0032): rows pasted from a spreadsheet, each checked before
    // anything is added. Two are ready, one phase exists already and one is pasted twice.
    name: 'massal-tambah',
    // Taller than a laptop screen, so the whole dialog fits, down to Tambah.
    view: { ...DESKTOP, height: 920 },
    path: `${P}/fase`,
    steps: [
      { click: words('Fase Baru', 'New Phase'), in: 'main' },
      { click: words('Banyak Sekaligus', 'Many at Once') },
      { focusFirst: '[role=dialog] textarea' },
      {
        type: words(
          [
            'Kode Fase\tNama Fase\tStatus\tTanggal Mulai\tTanggal Selesai',
            'FASE-2\tSiklus UAT 2 - 2027\tDirencanakan\t01/02/2027\t28/02/2027',
            'FASE-3\tSiklus UAT 3 - 2027\tDirencanakan\t01/03/2027\t31/03/2027',
            'SIKLUS-1-2026\tSiklus UAT 1 - 2026\tBerjalan\t\t',
            'FASE-3\tSiklus UAT 3 - 2027\tDirencanakan\t\t',
          ].join('\n'),
          [
            'Phase Code\tPhase Name\tStatus\tStart Date\tEnd Date',
            'FASE-2\tSiklus UAT 2 - 2027\tPlanned\t01/02/2027\t28/02/2027',
            'FASE-3\tSiklus UAT 3 - 2027\tPlanned\t01/03/2027\t31/03/2027',
            'SIKLUS-1-2026\tSiklus UAT 1 - 2026\tActive\t\t',
            'FASE-3\tSiklus UAT 3 - 2027\tPlanned\t\t',
          ].join('\n'),
        ),
      },
      { click: words('Periksa', 'Check') },
    ],
    ready: words('2 siap · 2 dilewati', '2 ready · 2 skipped'),
  },
]

// ---------------------------------------------------------------- the demo, built and answered
function buildDemo(dir) {
  const vitePackage = createRequire(join(webDir, 'package.json')).resolve('vite/package.json')
  const viteBin = join(dirname(vitePackage), JSON.parse(readFileSync(vitePackage, 'utf8')).bin.vite)
  const result = spawnSync(
    process.execPath,
    [
      viteBin,
      'build',
      '--mode',
      'demo',
      `--base=${BASE_PATH}/`,
      '--outDir',
      dir,
      '--emptyOutDir',
      '--logLevel',
      'error',
    ],
    { cwd: webDir, stdio: ['ignore', 'ignore', 'inherit'] },
  )
  if (result.status !== 0) throw new Error('the demo build failed')
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

/** Addresses the pages asked for outside the build; refused, and listed after the run. */
const refused = new Set()

/** The build's file for an address under /testboard/; index.html for every app page. */
function fileFor(dir, pathname) {
  const relative = normalize(decodeURIComponent(pathname.slice(BASE_PATH.length + 1)))
  const file = join(dir, relative)
  if (file.startsWith(dir + sep) && existsSync(file) && statSync(file).isFile()) return file
  return join(dir, 'index.html')
}

/** Answers the page's requests from the build; refuses the rest (the API, other websites). */
function answerFromBuild(cdp, sessionId, dir) {
  return cdp.on('Fetch.requestPaused', sessionId, ({ requestId, request }) => {
    const url = new URL(request.url)
    const ours =
      url.origin === ORIGIN &&
      url.pathname.startsWith(`${BASE_PATH}/`) &&
      !url.pathname.startsWith(`${BASE_PATH}/api/`)
    if (!ours) {
      refused.add(`${url.origin}${url.pathname}`)
      cdp
        .send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }, sessionId)
        .catch(() => {})
      return
    }
    const file = fileFor(dir, url.pathname)
    cdp
      .send(
        'Fetch.fulfillRequest',
        {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'Content-Type', value: TYPES[extname(file)] ?? 'application/octet-stream' },
          ],
          body: readFileSync(file).toString('base64'),
        },
        sessionId,
      )
      .catch(() => {})
  })
}

// ---------------------------------------------------------------- the browser
const browserPath = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((path) => path && existsSync(path))
if (!browserPath) throw new Error('Chrome or Edge not found; set CHROME_PATH')

/** A small DevTools protocol client over the WebSocket built into Node. */
function connect(url) {
  return new Promise((resolveOpen, rejectOpen) => {
    const socket = new WebSocket(url)
    const pending = new Map()
    const listeners = new Set()
    let nextId = 0
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data))
      if (message.id && pending.has(message.id)) {
        const { resolveCall, rejectCall } = pending.get(message.id)
        pending.delete(message.id)
        if (message.error) rejectCall(new Error(`${message.error.message} (${message.error.code})`))
        else resolveCall(message.result)
      } else if (message.method) {
        for (const listener of listeners) listener(message)
      }
    })
    // A browser that closes leaves no answer behind: settle every waiting call.
    socket.addEventListener('close', () => {
      for (const { rejectCall } of pending.values()) rejectCall(new Error('the browser closed'))
      pending.clear()
    })
    socket.addEventListener('error', () => rejectOpen(new Error(`cannot reach ${url}`)))
    socket.addEventListener('open', () =>
      resolveOpen({
        send(method, params = {}, sessionId) {
          const id = ++nextId
          socket.send(JSON.stringify({ id, method, params, sessionId }))
          return new Promise((resolveCall, rejectCall) =>
            pending.set(id, { resolveCall, rejectCall }),
          )
        },
        once(method, sessionId, timeoutMs = 20_000) {
          return new Promise((resolveEvent, rejectEvent) => {
            const timer = setTimeout(() => {
              listeners.delete(listener)
              rejectEvent(new Error(`no ${method} within ${timeoutMs} ms`))
            }, timeoutMs)
            const listener = (message) => {
              if (message.method === method && message.sessionId === sessionId) {
                clearTimeout(timer)
                listeners.delete(listener)
                resolveEvent(message.params)
              }
            }
            listeners.add(listener)
          })
        },
        /** Calls `handle` for every `method` event of this page; returns the way to stop. */
        on(method, sessionId, handle) {
          const listener = (message) => {
            if (message.method === method && message.sessionId === sessionId) handle(message.params)
          }
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        close: () => socket.close(),
      }),
    )
  })
}

async function launch(profile) {
  const env = { ...process.env }
  // A compatibility setting some Windows shells pass on makes the browser refuse to start.
  delete env.__COMPAT_LAYER
  const child = spawn(
    browserPath,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      // No address can be looked up: the script answers the website's own requests itself.
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--disable-background-networking',
      '--hide-scrollbars',
      '--mute-audio',
      '--force-color-profile=srgb',
      'about:blank',
    ],
    { env, stdio: 'ignore' },
  )
  const portFile = join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await sleep(100)
  if (!existsSync(portFile)) {
    child.kill()
    throw new Error('the browser did not start (no DevToolsActivePort)')
  }
  await sleep(100)
  const [debugPort, path] = readFileSync(portFile, 'utf8').trim().split(/\r?\n/)
  const cdp = await connect(`ws://127.0.0.1:${debugPort}${path}`)
  return {
    cdp,
    async close() {
      await cdp.send('Browser.close').catch(() => {})
      cdp.close()
      for (let i = 0; i < 50 && child.exitCode === null; i++) await sleep(100)
      if (child.exitCode === null) child.kill()
    },
  }
}

/** Remove a folder this script made; the browser may hold files for a moment after closing. */
async function removeDir(dir) {
  for (let i = 0; i < 20; i++) {
    try {
      rmSync(dir, { recursive: true, force: true })
      return
    } catch {
      await sleep(250)
    }
  }
}

// ---------------------------------------------------------------- one tab, one picture
const js = (value) => JSON.stringify(value)

async function evaluate(cdp, sessionId, expression) {
  const result = await cdp.send(
    'Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  )
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? 'script error')
  }
  return result.result.value
}

async function waitFor(cdp, sessionId, expression, what, timeoutMs = 20_000) {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    if (await evaluate(cdp, sessionId, expression).catch(() => false)) return
    await sleep(150)
  }
  throw new Error(`timed out waiting for ${what}`)
}

/**
 * A new tab whose requests the build answers. It keeps the page's errors, so a picture that
 * cannot be taken says why.
 */
async function openTab(cdp, dir, view) {
  // Like a private window: nothing another picture chose (a name at the table, a language, a
  // dismissed note) carries over, also while several are taken at once.
  const { browserContextId } = await cdp.send('Target.createBrowserContext')
  const { targetId } = await cdp.send('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
  })
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
  const errors = []
  const stops = [
    answerFromBuild(cdp, sessionId, dir),
    cdp.on('Runtime.exceptionThrown', sessionId, ({ exceptionDetails }) =>
      errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text),
    ),
    cdp.on('Network.loadingFailed', sessionId, ({ errorText, type }) =>
      errors.push(`${type} failed: ${errorText}`),
    ),
  ]
  const close = async () => {
    for (const stop of stops) stop()
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {})
    await cdp.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {})
  }
  try {
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, sessionId)
    await cdp.send('Network.enable', {}, sessionId)
    await cdp.send('Page.enable', {}, sessionId)
    await cdp.send('Runtime.enable', {}, sessionId)
    await cdp.send('Emulation.setDeviceMetricsOverride', view, sessionId)
    // Every tab acts as the one in front, so the cursor shows in the field being filled in.
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: view.mobile }, sessionId)
    await cdp.send(
      'Emulation.setEmulatedMedia',
      { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
      sessionId,
    )
  } catch (error) {
    await close()
    throw error
  }
  return {
    sessionId,
    close,
    /** The error, with where the page stood and the page's own first error. */
    async explain(error) {
      const seen = await evaluate(
        cdp,
        sessionId,
        `location.href + '\\n    shows: ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`,
      ).catch(() => 'unknown')
      const first = errors[0] ? `\n    page error: ${errors[0].split('\n')[0]}` : ''
      return new Error(`${error.message}\n    at: ${seen}${first}`)
    },
  }
}

/** Text on screen, ignoring case and runs of spaces. */
const hasText = (text) => `(() => {
  const want = ${js(text)}.toLowerCase().replace(/\\s+/g, ' ')
  return document.body.innerText.toLowerCase().replace(/\\s+/g, ' ').includes(want)
})()`

/** No loading spinner is left on screen. */
const settled = `(() => {
  const busy = [...document.querySelectorAll('[role="status"], [aria-busy="true"]')].some(
    (el) => el.getAttribute('aria-busy') === 'true' || /memuat|loading/i.test(el.textContent || ''),
  )
  return document.readyState === 'complete' && !busy
})()`

const CLICKABLE = 'a, button, summary, label, [role="tab"], [role="menuitem"]'

/** The element (a link, a button, a menu or a checkbox label) whose own text is this, inside `scope`. */
const byText = (text, scope = 'body', action = 'click') => `(() => {
  const want = ${js(text)}.trim().toLowerCase()
  const scopeEl = document.querySelector(${js(scope)}) || document.body
  const norm = (el) => (el.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase()
  // A button still waiting for its data is not pressed yet; the step tries again.
  const found = [...scopeEl.querySelectorAll(${js(CLICKABLE)})].filter((el) => !el.disabled)
  const target = found.find((el) => norm(el) === want) || found.find((el) => norm(el).startsWith(want))
  if (!target) return false
  target.scrollIntoView({ block: 'center', behavior: 'instant' })
  if (${js(action)} === 'click') target.click()
  return true
})()`

/** Text anywhere on the page, brought to the middle of the screen. */
const scrollToText = (text) => `(() => {
  const want = ${js(text)}.trim().toLowerCase()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    if ((walker.currentNode.textContent || '').trim().toLowerCase() === want) {
      walker.currentNode.parentElement.scrollIntoView({ block: 'center', behavior: 'instant' })
      return true
    }
  }
  return false
})()`

/** Text brought just under the sticky page header, so what follows it fills the picture. */
const scrollTextToTop = (text, scope = 'body') => `(() => {
  const want = ${js(text)}.trim().toLowerCase()
  const inside = document.querySelector(${js(scope)})
  if (!inside) return false
  const walker = document.createTreeWalker(inside, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const found = (walker.currentNode.textContent || '').trim().toLowerCase()
    if (found === want || found.startsWith(want + ' (')) {
      const header = document.querySelector('body header')
      const edge = header ? header.getBoundingClientRect().bottom : 0
      const top = walker.currentNode.parentElement.getBoundingClientRect().top
      window.scrollBy({ top: Math.round(top - edge - 32), behavior: 'instant' })
      return true
    }
  }
  return false
})()`

/**
 * After a scroll, no line may sit half under the sticky page header: the page moves down until
 * the cut text shows whole, with a little room under the header.
 */
const ALIGN_TOP = `(() => {
  const header = document.querySelector('body header')
  if (!header) return 0
  const edge = header.getBoundingClientRect().bottom
  const cut = [...document.querySelectorAll('main :is(li, p, h1, h2, h3, h4, label, button)')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.height > 0 && r.top < edge && r.bottom > edge)
  if (cut.length === 0) return 0
  const by = Math.round(Math.min(...cut.map((r) => r.top)) - edge - 12)
  window.scrollBy({ top: by, behavior: 'instant' })
  return by
})()`

const clickFirst = (selector) => `(() => {
  const target = document.querySelector(${js(selector)})
  if (!target) return false
  target.click()
  return true
})()`

/** The first element that matches, focused, so that typing goes into it. */
const focusFirst = (selector) => `(() => {
  const target = document.querySelector(${js(selector)})
  if (!target) return false
  target.focus()
  return document.activeElement === target
})()`

/** Chooses an option of a list by its text, the way a person's choice reaches the page. */
const chooseOption = (text, selector) => `(() => {
  const want = ${js(text)}.trim().toLowerCase()
  const list = document.querySelector(${js(selector)})
  const option = [...(list?.options ?? [])].find((o) => o.text.trim().toLowerCase() === want)
  if (!option) return false
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(list, option.value)
  list.dispatchEvent(new Event('change', { bubbles: true }))
  return true
})()`

/** The app shows its first screen, or the run stops at once with the page's own error. */
async function checkAppStarts(cdp, dir) {
  const tab = await openTab(cdp, dir, DESKTOP)
  try {
    await cdp.send('Page.navigate', { url: `${ORIGIN}${BASE_PATH}/` }, tab.sessionId)
    await waitFor(
      cdp,
      tab.sessionId,
      `document.querySelector('#root')?.childElementCount > 0`,
      'the app to start',
    )
  } catch (error) {
    throw await tab.explain(error)
  } finally {
    await tab.close()
  }
}

async function photograph(cdp, dir, shot, locale) {
  const tab = await openTab(cdp, dir, shot.view)
  const { sessionId } = tab
  try {
    // The language, and the welcome tour already seen, before the app starts.
    await cdp.send(
      'Page.addScriptToEvaluateOnNewDocument',
      {
        source: `try {
          localStorage.setItem('tb.locale', ${js(locale)})
          localStorage.setItem('tb-tour-done-v1', '1')
        } catch {}`,
      },
      sessionId,
    )
    const open = async (path) => {
      const loaded = cdp.once('Page.loadEventFired', sessionId)
      await cdp.send('Page.navigate', { url: `${ORIGIN}${BASE_PATH}${path}` }, sessionId)
      await loaded
      await waitFor(cdp, sessionId, settled, `${path} to load`)
    }
    await open(shot.path)
    for (const step of shot.steps ?? []) {
      if (step.wait) {
        await waitFor(cdp, sessionId, hasText(step.wait[locale]), `"${step.wait[locale]}"`)
      } else if (step.follow || step.click) {
        const text = (step.follow ?? step.click)[locale]
        await waitFor(cdp, sessionId, byText(text, step.in), `a link or button "${text}"`)
      } else if (step.followFirst) {
        await waitFor(cdp, sessionId, clickFirst(step.followFirst), step.followFirst)
      } else if (step.focusFirst) {
        await waitFor(cdp, sessionId, focusFirst(step.focusFirst), step.focusFirst)
      } else if (step.type) {
        // Into the field that has the focus, as typing would (one text, or one per language).
        const text = typeof step.type === 'string' ? step.type : step.type[locale]
        await cdp.send('Input.insertText', { text }, sessionId)
      } else if (step.choose) {
        const text = step.choose[locale]
        await waitFor(cdp, sessionId, chooseOption(text, step.in), `the option "${text}"`)
      } else if (step.go) {
        await evaluate(
          cdp,
          sessionId,
          `history.pushState({}, '', ${js(`${BASE_PATH}${step.go}`)}),
          dispatchEvent(new PopStateEvent('popstate', { state: history.state }))`,
        )
      } else if (step.pause) {
        // Lets a short message (a toast) go away before the picture.
        await sleep(step.pause)
      }
      await sleep(300)
      await waitFor(cdp, sessionId, settled, 'the page to settle')
    }
    if (shot.then) {
      const pathname = await evaluate(cdp, sessionId, 'location.pathname')
      await open(shot.then(pathname))
    }
    await waitFor(cdp, sessionId, hasText(shot.ready[locale]), `"${shot.ready[locale]}"`)
    if (shot.scroll) {
      const text = shot.scroll[locale]
      const scroll =
        shot.scrollTo === 'top' ? scrollTextToTop(text, shot.scrollIn) : scrollToText(text)
      await waitFor(cdp, sessionId, scroll, `"${text}" to scroll to`)
      await sleep(300)
      await evaluate(cdp, sessionId, ALIGN_TOP)
    }
    await evaluate(cdp, sessionId, 'document.fonts.ready.then(() => true)')
    await sleep(600)

    let clip
    if (shot.clip) {
      const box = await evaluate(
        cdp,
        sessionId,
        `(() => {
          const el = document.querySelector(${js(shot.clip)})
          if (!el) return null
          const r = el.getBoundingClientRect()
          return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
        })()`,
      )
      if (!box) throw new Error(`nothing matches ${shot.clip}`)
      const pad = 16
      clip = {
        x: Math.max(0, Math.floor(box.x - pad)),
        y: Math.max(0, Math.floor(box.y - pad)),
        width: Math.ceil(box.width + pad * 2),
        height: Math.ceil(box.height + pad * 2),
        scale: 1,
      }
    }
    const { data } = await cdp.send(
      'Page.captureScreenshot',
      { format: 'webp', quality: 84, ...(clip ? { clip, captureBeyondViewport: true } : {}) },
      sessionId,
    )
    return Buffer.from(data, 'base64')
  } catch (error) {
    throw await tab.explain(error)
  } finally {
    await tab.close()
  }
}

/** Width and height of a WebP file (lossy, lossless or extended). */
function webpSize(data) {
  const kind = data.toString('ascii', 12, 16)
  if (kind === 'VP8X') {
    return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3) }
  }
  if (kind === 'VP8 ') {
    return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff }
  }
  if (kind === 'VP8L') {
    const bits = data.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  throw new Error('not a WebP file')
}

// ---------------------------------------------------------------- run
const only = process.argv.slice(2)
const unknown = only.filter((name) => !SHOTS.some((shot) => shot.name === name))
if (unknown.length) throw new Error(`unknown picture: ${unknown.join(', ')}`)
const wanted = only.length ? SHOTS.filter((shot) => only.includes(shot.name)) : SHOTS

// Sizes of pictures this run does not take stay as they were. A one-word name is written without
// quotes (see the end of this script), so the quotes are optional here.
const previous = existsSync(manifestFile) ? readFileSync(manifestFile, 'utf8') : ''
const sizes = {}
for (const match of previous.matchAll(
  /'?([a-z-]+)'?: \{ id: \{ width: (\d+), height: (\d+) \}, en: \{ width: (\d+), height: (\d+) \} \}/g,
)) {
  sizes[match[1]] = {
    id: { width: +match[2], height: +match[3] },
    en: { width: +match[4], height: +match[5] },
  }
}

const work = mkdtempSync(join(tmpdir(), 'testboard-guide-'))
const failures = []
let browser
try {
  console.log('Building the demo under /testboard/ ...')
  const dist = join(work, 'dist')
  buildDemo(dist)
  const profile = join(work, 'profile')
  mkdirSync(profile)
  browser = await launch(profile)
  await checkAppStarts(browser.cdp, dist)
  for (const locale of LOCALES) mkdirSync(join(outDir, locale), { recursive: true })
  const jobs = LOCALES.flatMap((locale) => wanted.map((shot) => ({ locale, shot })))
  const takeTurns = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { locale, shot } = job
      try {
        const data = await photograph(browser.cdp, dist, shot, locale)
        writeFileSync(join(outDir, locale, `${shot.name}.webp`), data)
        const size = webpSize(data)
        sizes[shot.name] = { ...sizes[shot.name], [locale]: size }
        console.log(
          `${locale}/${shot.name}.webp  ${size.width}x${size.height}  ${Math.round(data.length / 1024)} KB`,
        )
      } catch (error) {
        failures.push(`${locale}/${shot.name}: ${error.message}`)
        console.error(`FAILED ${locale}/${shot.name}: ${error.message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: TABS }, takeTurns))
} finally {
  await browser?.close()
  await removeDir(work)
}

if (refused.size) console.log(`\nRefused (outside the build): ${[...refused].join(', ')}`)

const names = SHOTS.map((shot) => shot.name).filter((name) => sizes[name]?.id && sizes[name]?.en)
const lines = names.map((name) => {
  const { id, en } = sizes[name]
  // Quoted only when needed, as Prettier writes it, so `npm run check` passes as generated.
  const key = /^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`
  return `  ${key}: { id: { width: ${id.width}, height: ${id.height} }, en: { width: ${en.width}, height: ${en.height} } },`
})
mkdirSync(dirname(manifestFile), { recursive: true })
writeFileSync(
  manifestFile,
  `// Made by scripts/guide-screenshots.mjs (npm run guide:screenshots); do not edit by hand.
// The size of every guide picture, so the page keeps their space while they load.
export const GUIDE_SHOTS = {
${lines.join('\n')}
} as const

export type GuideShot = keyof typeof GUIDE_SHOTS
`,
)
if (failures.length) {
  console.error(`\n${failures.length} picture(s) failed:\n${failures.join('\n')}`)
  process.exit(1)
}
