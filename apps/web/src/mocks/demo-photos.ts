import type { ExecutionStatus } from '@testboard/shared'
import type { MockDb, MockFile, MockFileLink } from './seed.js'

/**
 * Evidence photos for demo mode (ADR 0034). The demo has no server to keep files, so each photo
 * is a small drawing of a made-up application screen: nothing on it comes from a real system.
 */
const TONES = {
  good: { soft: '#e0f4ea', ink: '#17734a', mark: 'M-9 0 l6 7 l12 -14' },
  bad: { soft: '#fde8e5', ink: '#b42318', mark: 'M-7 -7 L7 7 M7 -7 L-7 7' },
  wait: { soft: '#fff4d6', ink: '#8a5208', mark: 'M0 -9 L0 3 M0 8 L0 9' },
} as const

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** At most `rows` lines of about `width` characters, cut between words. */
function lines(text: string, width: number, rows: number): string[] {
  const out: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > width) {
      out.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) out.push(line)
  return out.length <= rows ? out : [...out.slice(0, rows - 1), `${out[rows - 1]} …`]
}

/** The address of one drawn screen: the page that was tested and the message it showed. */
export function demoPhoto({
  app,
  page,
  message,
  tone,
}: {
  app: string
  page: string
  message: string
  tone: keyof typeof TONES
}): string {
  const c = TONES[tone]
  const title = lines(page, 52, 2)
    .map((text, i) => `<text x="208" y="${232 + i * 44}" font-size="34">${xml(text)}</text>`)
    .join('')
  const fields = [0, 1]
    .map((i) => {
      const x = 208 + i * 440
      return (
        `<rect x="${x}" y="322" width="150" height="14" rx="7" fill="#c3d0df"/>` +
        `<rect x="${x}" y="350" width="424" height="62" rx="10" fill="#f5f8fc" stroke="#c3d0df" stroke-width="2"/>` +
        `<rect x="${x + 22}" y="373" width="${230 - i * 60}" height="16" rx="8" fill="#a9b8ca"/>`
      )
    })
    .join('')
  const note = lines(message, 62, 2)
  const noteText = note
    .map(
      (text, i) =>
        `<text x="284" y="${note.length === 1 ? 513 : 498 + i * 32}" font-size="25" fill="${c.ink}">${xml(text)}</text>`,
    )
    .join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">' +
    '<g font-family="Inter, Segoe UI, Arial, sans-serif" font-weight="600" fill="#1d2939">' +
    '<rect width="1280" height="720" fill="#eef3fa"/>' +
    '<rect width="1280" height="52" fill="#dbe4f0"/>' +
    '<circle cx="34" cy="26" r="8" fill="#e58a80"/><circle cx="60" cy="26" r="8" fill="#eec36a"/>' +
    '<circle cx="86" cy="26" r="8" fill="#78c69b"/>' +
    '<rect x="128" y="11" width="620" height="30" rx="15" fill="#ffffff"/>' +
    '<text x="150" y="32" font-size="17" font-weight="400" fill="#556273">staging.demo.invalid</text>' +
    '<rect y="52" width="1280" height="76" fill="#17569a"/>' +
    `<text x="48" y="100" font-size="28" fill="#ffffff">${xml(app)}</text>` +
    '<circle cx="1216" cy="90" r="22" fill="#8ab7e6"/>' +
    '<rect x="160" y="168" width="960" height="490" rx="20" fill="#ffffff" stroke="#dde6f1" stroke-width="2"/>' +
    `${title}${fields}` +
    `<rect x="208" y="456" width="864" height="96" rx="14" fill="${c.soft}"/>` +
    `<g transform="translate(246 504)"><circle r="21" fill="${c.ink}"/>` +
    `<path d="${c.mark}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>` +
    noteText +
    '<rect x="208" y="582" width="200" height="50" rx="10" fill="#17569a"/>' +
    '<rect x="248" y="600" width="120" height="14" rx="7" fill="#ffffff"/>' +
    '</g></svg>'
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const TONE_OF: Partial<Record<ExecutionStatus, keyof typeof TONES>> = {
  PASSED: 'good',
  FAILED: 'bad',
  BLOCKED: 'wait',
}

/**
 * Photos for the demo's results and problems, by the same rule as the real ones: every result
 * that is not as expected and every problem has at least one (EVIDENCE_REQUIRED), most of the
 * others too. Added last, so the ids of everything else stay what they were.
 */
export function addDemoPhotos(db: MockDb, id: () => string) {
  const add = (
    projectId: string,
    name: string,
    url: string,
    uploadedBy: string,
    at: string,
  ): string => {
    const size = 182_400 + ((db.files.length * 37_813) % 240_000)
    const file: MockFile = {
      id: id(),
      projectId,
      evidence_type: 'SCREENSHOT',
      original_filename: `${name}.png`,
      original_mime: 'image/png',
      stored_mime: 'image/webp',
      original_size_bytes: size,
      stored_size_bytes: Math.round(size * 0.42),
      compression_method: 'WEBP_LOSSLESS',
      compression_note: null,
      processing_status: 'READY',
      scan_status: 'CLEAN',
      scan_engine: 'BASIC',
      failure_reason: null,
      uploadedBy,
      uploaded_at: at,
      processed_at: at,
      deleted: false,
      url,
    }
    db.files.push(file)
    return file.id
  }
  const link = (fileId: string, caption: string | null): MockFileLink => ({
    fileId,
    caption,
    step_number: null,
  })

  const byDate = [...db.executions].sort((a, b) => a.tested_at.localeCompare(b.tested_at))
  for (const [index, e] of byDate.entries()) {
    const tone = TONE_OF[e.result_status]
    const runCase = db.runCases.find((rc) => rc.id === e.runCaseId)
    const testCase = db.cases.find((c) => c.id === runCase?.caseId)
    const project = db.projects.find((p) => p.id === testCase?.projectId)
    if (!tone || !testCase || !project || (tone === 'good' && index % 5 === 4)) continue
    const note = e.actual_result?.trim() || null
    const photos = tone === 'bad' && index % 2 === 0 ? 2 : 1
    e.files = Array.from({ length: photos }, (_, n) =>
      link(
        add(
          project.id,
          `${testCase.case_code.toLowerCase()}-percobaan-${e.attempt_number}${n > 0 ? '-detail' : ''}`,
          demoPhoto({
            app: project.name,
            page: testCase.title,
            message: tone === 'good' ? 'Berhasil. Data sudah tersimpan.' : (note ?? ''),
            tone,
          }),
          e.testerId,
          e.tested_at,
        ),
        tone === 'good' ? null : note,
      ),
    )
  }
  for (const d of db.defects) {
    // A problem found in a UAT carries the photos of the attempt that found it.
    const first = db.executions.find((e) => e.id === d.executionIds[0])
    if (first?.files?.length) {
      d.files = first.files.map((file) => ({ ...file }))
      continue
    }
    const project = db.projects.find((p) => p.id === d.projectId)
    if (!project) continue
    d.files = [
      link(
        add(
          project.id,
          `${d.bug_code.toLowerCase()}-laporan`,
          demoPhoto({ app: project.name, page: 'Laporan pengguna', message: d.title, tone: 'bad' }),
          d.reportedBy ?? '2',
          d.created_at,
        ),
        null,
      ),
    ]
  }
}
