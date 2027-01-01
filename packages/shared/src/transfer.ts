import { z } from 'zod'
import type { ApiErrorCode } from './api.js'
import { codeLabel, type CodeGroup } from './code-labels.js'
import { LOCALES, type Locale } from './enums.js'
import { formatWib } from './report.js'
import type { TabularSheet, TabularValue } from './tabular.js'

/**
 * Download and import of a project's data in TestBoard's own files (ADR 0022): Excel for the
 * data, a ZIP when files go along. Headers follow the reader's language and both languages
 * are read back, so a downloaded file can be edited and imported again.
 */

export const TRANSFER_KINDS = ['scenarios', 'results', 'bugs', 'uat', 'devitems'] as const
export type TransferKind = (typeof TRANSFER_KINDS)[number]
/** What an import can bring in: a project's data, or the website's accounts (Super Admin). */
export type TransferImportKind = TransferKind | 'accounts'

export const EXPORT_FORMATS = ['xlsx', 'zip'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

/** Upper limits for an import upload: one workbook, or a ZIP with the workbook and its files. */
export const TRANSFER_LIMITS = {
  workbookBytes: 40 * 1024 * 1024,
  zipBytes: 300 * 1024 * 1024,
  rows: 5000,
  files: 3000,
  /** Rows sent back in a preview; the counts always cover every row. */
  previewRows: 300,
} as const

const idString = z.string().regex(/^\d{1,20}$/)

/** Start of the website address as the browser sees it, for links to files. */
const linkBase = z
  .string()
  .trim()
  .max(300)
  .refine((value) => /^https?:\/\/[^\s]+$/i.test(value), 'An http(s) address')

export const exportQuerySchema = z.object({
  format: z.enum(EXPORT_FORMATS).default('xlsx'),
  locale: z.enum(LOCALES).default('id'),
  link_base: linkBase.optional(),
  /** A Fase id, or "none" for scenarios not in a Fase yet. */
  cycle: z.union([idString, z.literal('none')]).optional(),
  /** Feature (module) code. */
  module: z.string().trim().max(40).optional(),
  /** One scenario (its results). */
  case: idString.optional(),
  /** One UAT (its results). */
  uat: idString.optional(),
})
export type ExportQueryInput = z.input<typeof exportQuerySchema>
export type ExportQuery = z.output<typeof exportQuerySchema>

// ----------------------------------------------------------------------------- links

/** Where a file opens in TestBoard, for anyone signed in to its project. */
export function fileLink(base: string, projectCode: string, fileId: string): string {
  const root = base.endsWith('/') ? base : `${base}/`
  return `${root}projects/${encodeURIComponent(projectCode)}/berkas/${fileId}`
}

/** The file id of a TestBoard file link of this project (any address), or null. */
export function fileIdFromLink(text: string, projectCode: string): string | null {
  const match = /\/projects\/([^/\s?#]+)\/berkas\/(\d{1,20})(?=[/?#\s]|$)/.exec(text.trim())
  if (!match) return null
  let code: string
  try {
    code = decodeURIComponent(match[1] ?? '')
  } catch {
    return null
  }
  return code.toUpperCase() === projectCode.toUpperCase() ? (match[2] ?? null) : null
}

/** Several values in one cell: one per line (a semicolon also works). */
export function cellLines(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/\r?\n|;/)
    .map((part) => part.trim())
    .filter(Boolean)
}

// --------------------------------------------------------------------------- columns

type ColumnKind = 'text' | 'number' | 'datetime' | 'lines' | { code: CodeGroup }

export interface TransferColumn<K extends string = string> {
  key: K
  header: Record<Locale, string>
  kind: ColumnKind
  /** Other headers read as this column on import. */
  aliases?: string[]
  /** Information only: never read on import. */
  readOnly?: boolean
  /** Only in a ZIP download (paths of the files inside the ZIP). */
  zipOnly?: boolean
}

const column = <K extends string>(
  key: K,
  id: string,
  en: string,
  kind: ColumnKind = 'text',
  extra: Pick<TransferColumn<K>, 'aliases' | 'readOnly' | 'zipOnly'> = {},
): TransferColumn<K> => ({ key, header: { id, en }, kind, ...extra })

export const SCENARIO_COLUMNS = [
  column('code', 'Kode skenario', 'Scenario code', 'text', {
    aliases: ['case_code', 'kode', 'kode test case', 'id uat', 'test case id'],
  }),
  column('phase', 'Fase', 'Phase'),
  column('module_code', 'Kode fitur', 'Feature code', 'text', {
    aliases: ['module_code', 'kode modul', 'modul', 'module'],
  }),
  column('module_name', 'Nama fitur', 'Feature name', 'text', { aliases: ['nama modul'] }),
  column('title', 'Judul', 'Title', 'text', { aliases: ['judul skenario', 'skenario'] }),
  column('actor', 'Aktor', 'Actor', 'text', { aliases: ['actor_label', 'peran'] }),
  column('preconditions', 'Prasyarat', 'Preconditions'),
  column('steps', 'Langkah pengujian', 'Test steps', 'text', {
    aliases: ['test_steps_text', 'langkah'],
  }),
  column('expected', 'Hasil yang diharapkan', 'Expected result', 'text', {
    aliases: ['expected_result', 'hasil diharapkan'],
  }),
  column(
    'priority',
    'Prioritas',
    'Priority',
    { code: 'casePriority' },
    {
      aliases: ['priority_code'],
    },
  ),
  column(
    'type',
    'Jenis pengujian',
    'Test type',
    { code: 'testType' },
    {
      aliases: ['test_type_code', 'jenis'],
    },
  ),
  column('category', 'Kategori', 'Category'),
  column('requirements', 'Referensi kebutuhan', 'Requirement references', 'text', {
    aliases: ['requirement_refs', 'referensi'],
  }),
  column(
    'status',
    'Status skenario',
    'Scenario status',
    { code: 'caseStatus' },
    {
      aliases: ['case_status'],
    },
  ),
  column('version', 'Versi', 'Version', 'number', { readOnly: true }),
  column(
    'latest_result',
    'Hasil terakhir',
    'Latest result',
    { code: 'execution' },
    {
      readOnly: true,
    },
  ),
  column('latest_at', 'Diuji terakhir (WIB)', 'Last tested (WIB)', 'datetime', {
    readOnly: true,
  }),
  column('doc_links', 'Link dokumen acuan', 'Reference document links', 'lines'),
  column('doc_files', 'Berkas dokumen acuan', 'Reference document files', 'lines', {
    zipOnly: true,
  }),
] as const

export const RESULT_COLUMNS = [
  column('code', 'Kode skenario', 'Scenario code', 'text', {
    aliases: ['case_code', 'kode', 'id uat'],
  }),
  column('title', 'Judul', 'Title', 'text', { readOnly: true }),
  column('phase', 'Fase', 'Phase', 'text', { readOnly: true }),
  column('module_code', 'Kode fitur', 'Feature code', 'text', { readOnly: true }),
  column('source', 'Sumber', 'Source', 'text', { readOnly: true }),
  column('attempt', 'Percobaan ke', 'Attempt', 'number', { readOnly: true }),
  column(
    'result',
    'Hasil',
    'Result',
    { code: 'execution' },
    {
      aliases: ['hasil uji', 'status', 'result_status', 'status uat'],
    },
  ),
  column('actual', 'Hasil aktual', 'Actual result', 'text', { aliases: ['actual_result'] }),
  column('notes', 'Catatan', 'Notes', 'text', { aliases: ['keterangan'] }),
  column('reporter', 'Dilaporkan oleh', 'Reported by', 'text', {
    aliases: ['penguji', 'tester', 'pelapor', 'reporter_name'],
  }),
  column('reporter_email', 'Email pelapor', 'Reporter email'),
  column('tested_at', 'Waktu uji (WIB)', 'Tested at (WIB)', 'datetime', {
    aliases: ['tanggal uji', 'tested_at', 'tested at'],
  }),
  column('browser', 'Browser', 'Browser'),
  column('device', 'Perangkat', 'Device'),
  column('os', 'Sistem operasi', 'Operating system'),
  column('evidence_links', 'Link bukti', 'Evidence links', 'lines'),
  column('evidence_files', 'Berkas bukti', 'Evidence files', 'lines', { zipOnly: true }),
  column('bugs', 'Masalah terkait', 'Linked problems', 'lines', { readOnly: true }),
] as const

export const BUG_COLUMNS = [
  column('code', 'Kode masalah', 'Problem code', 'text', {
    aliases: ['bug_code', 'kode bug', 'id bug'],
  }),
  column('title', 'Judul', 'Title'),
  column('description', 'Deskripsi', 'Description'),
  column('steps', 'Langkah untuk mengulang', 'Steps to reproduce', 'text', {
    aliases: ['steps_to_reproduce'],
  }),
  column('expected', 'Yang seharusnya terjadi', 'Expected behaviour', 'text', {
    aliases: ['expected_behavior'],
  }),
  column('actual', 'Yang terjadi', 'Actual behaviour', 'text', { aliases: ['actual_behavior'] }),
  column(
    'severity',
    'Tingkat dampak',
    'Impact',
    { code: 'severity' },
    {
      aliases: ['severity', 'severity_code'],
    },
  ),
  column(
    'priority',
    'Prioritas',
    'Priority',
    { code: 'defectPriority' },
    {
      aliases: ['priority_code'],
    },
  ),
  column('status', 'Status', 'Status', { code: 'defectStatus' }, { aliases: ['status_code'] }),
  column('phase', 'Fase', 'Phase'),
  column('module_code', 'Kode fitur', 'Feature code', 'text', { aliases: ['module_code'] }),
  column('scenarios', 'Skenario terkait', 'Linked scenarios', 'lines', { readOnly: true }),
  column('reporter', 'Dilaporkan oleh', 'Reported by', 'text', { aliases: ['pelapor'] }),
  column('reporter_contact', 'Kontak pelapor', 'Reporter contact'),
  column('assignee', 'Ditugaskan ke', 'Assigned to', 'text', { readOnly: true }),
  column('environment', 'Lingkungan', 'Environment', 'text', { aliases: ['environment_name'] }),
  column('build', 'Versi aplikasi', 'App version', 'text', { aliases: ['build_version'] }),
  column('fixed_in', 'Diperbaiki di versi', 'Fixed in version', 'text', {
    aliases: ['fixed_in_version'],
  }),
  column('created_at', 'Dilaporkan (WIB)', 'Reported (WIB)', 'datetime', { readOnly: true }),
  column('updated_at', 'Diperbarui (WIB)', 'Updated (WIB)', 'datetime', { readOnly: true }),
  column('evidence_links', 'Link lampiran', 'Attachment links', 'lines'),
  column('evidence_files', 'Berkas lampiran', 'Attachment files', 'lines', { zipOnly: true }),
] as const

/**
 * Pengembangan (ADR 0029, ADR 0030): the columns of the team's progress workbook, with its own
 * headers in Indonesian, plus the code of the Fitur each row belongs to. Values of Tahap, Status
 * and Prioritas are written in the workbook's own words (DEV_WORKBOOK_TERMS).
 */
export const DEV_ITEM_COLUMNS = [
  column('code', 'ID', 'ID', 'text', {
    aliases: ['kode', 'kode pengembangan', 'id pengembangan', 'item code'],
  }),
  column('phase', 'Phase', 'Phase', 'text', { aliases: ['fase'] }),
  column('title', 'Modul/Fitur', 'Module/Feature', 'text', {
    aliases: ['modul', 'nama modul', 'judul', 'title', 'module'],
  }),
  column('release', 'Sprint/Rilis', 'Sprint/Release', 'text', {
    aliases: ['sprint', 'rilis', 'release'],
  }),
  column('owner', 'Product Owner', 'Product Owner', 'text', { aliases: ['po', 'pemilik produk'] }),
  column('priority', 'Prioritas', 'Priority'),
  column('stage', 'Tahap Saat Ini', 'Current Stage', 'text', { aliases: ['tahap', 'stage'] }),
  column('status', 'Status', 'Status'),
  column('progress', '% Progress', '% Progress', 'number', {
    aliases: ['progres', 'persen progress', 'persen progres'],
  }),
  column('target', 'Target Selesai', 'Target Date', 'text', { aliases: ['target'] }),
  column('dev_pct', 'Dev %', 'Dev %', 'number', { aliases: ['persen dev'] }),
  column('qa_pct', 'QA %', 'QA %', 'number', { aliases: ['persen qa'] }),
  column('uat_pct', 'UAT %', 'UAT %', 'number', { aliases: ['persen uat'] }),
  column('follow_up', 'Tindak Lanjut', 'Follow-Up', 'text', { aliases: ['follow up'] }),
  column('updated_on', 'Update Terakhir', 'Last Updated', 'text', {
    aliases: ['last update', 'terakhir diperbarui', 'tanggal update'],
  }),
  column('feature_code', 'Kode Fitur', 'Feature Code', 'text', {
    aliases: ['kode fitur testboard', 'feature code', 'fitur terkait', 'linked features'],
  }),
] as const

export const PARTICIPANT_COLUMNS = [
  column('name', 'Nama', 'Name', 'text', { aliases: ['nama peserta', 'participant'] }),
  column('email', 'Email', 'Email', 'text', { aliases: ['e mail', 'email akun'] }),
  column('group', 'Kelompok', 'Group', 'text', { aliases: ['nama kelompok', 'meja'] }),
  column('table_number', 'Nomor meja', 'Table number', 'number', { aliases: ['no meja'] }),
  column('features', 'Fitur yang ditugaskan', 'Assigned features', 'lines'),
  column('contact_email', 'Email dari meja', 'Email typed at the table', 'text', {
    readOnly: true,
  }),
  column('account', 'Akun', 'Account', 'text', { readOnly: true }),
] as const

export const GROUP_COLUMNS = [
  column('table_number', 'Nomor meja', 'Table number', 'number', { aliases: ['no meja'] }),
  column('name', 'Kelompok', 'Group', 'text', { aliases: ['nama kelompok'] }),
  column('features', 'Fitur', 'Features', 'lines'),
  column('people', 'Peserta', 'Participants', 'lines', { readOnly: true }),
  column('valid_until', 'Kartu berlaku sampai (WIB)', 'Card valid until (WIB)', 'datetime', {
    readOnly: true,
  }),
] as const

export const ACCOUNT_COLUMNS = [
  column('name', 'Nama', 'Name', 'text', { aliases: ['display_name'] }),
  column('email', 'Email', 'Email'),
  column('role', 'Peran situs', 'Site role', 'text', { aliases: ['peran', 'role'] }),
  column('status', 'Status', 'Status', 'text', { readOnly: true }),
  column('projects', 'Proyek', 'Projects', 'lines', { readOnly: true }),
  column('last_login', 'Terakhir masuk (WIB)', 'Last sign-in (WIB)', 'datetime', {
    readOnly: true,
  }),
] as const

type KeysOf<C extends readonly TransferColumn[]> = C[number]['key']
export type ScenarioKey = KeysOf<typeof SCENARIO_COLUMNS>
export type ResultKey = KeysOf<typeof RESULT_COLUMNS>
export type BugKey = KeysOf<typeof BUG_COLUMNS>
export type DevItemKey = KeysOf<typeof DEV_ITEM_COLUMNS>
export type ParticipantKey = KeysOf<typeof PARTICIPANT_COLUMNS>
export type GroupKey = KeysOf<typeof GROUP_COLUMNS>
export type AccountKey = KeysOf<typeof ACCOUNT_COLUMNS>

export const TRANSFER_SHEETS = {
  scenarios: { id: 'Skenario', en: 'Scenarios' },
  results: { id: 'Hasil', en: 'Results' },
  bugs: { id: 'Masalah', en: 'Problems' },
  devitems: { id: 'Pengembangan', en: 'Development' },
  participants: { id: 'Peserta', en: 'Participants' },
  groups: { id: 'Kelompok', en: 'Groups' },
  accounts: { id: 'Akun', en: 'Accounts' },
  about: { id: 'Tentang berkas ini', en: 'About this file' },
} as const satisfies Record<string, Record<Locale, string>>

/** Folders inside a ZIP download. */
export const ZIP_FOLDERS = {
  evidence: { id: 'Bukti', en: 'Evidence' },
  documents: { id: 'Dokumen acuan', en: 'Reference documents' },
  attachments: { id: 'Lampiran masalah', en: 'Problem attachments' },
  uats: { id: 'UAT', en: 'UAT' },
} as const satisfies Record<string, Record<Locale, string>>

// ------------------------------------------------------------------------- writing

export type TransferRecord<K extends string> = Partial<
  Record<K, string | number | string[] | null | undefined>
>

function cellOf(
  value: string | number | string[] | null | undefined,
  kind: ColumnKind,
  locale: Locale,
): TabularValue {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value.join('\n')
  if (kind === 'number') return typeof value === 'number' ? value : Number(value)
  if (kind === 'datetime') return formatWib(String(value))
  if (typeof kind === 'object') return codeLabel(kind.code, String(value), locale)
  return String(value)
}

/** One sheet of a download: headers in the reader's language, labels instead of codes. */
export function transferSheet<K extends string>(
  name: Record<Locale, string>,
  columns: readonly TransferColumn<K>[],
  records: TransferRecord<K>[],
  locale: Locale,
  options: { zip?: boolean } = {},
): TabularSheet {
  const shown = columns.filter((c) => options.zip || !c.zipOnly)
  return {
    name: name[locale],
    header: shown.map((c) => c.header[locale]),
    rows: records.map((record) => shown.map((c) => cellOf(record[c.key], c.kind, locale))),
  }
}

/** The closing sheet: what the file holds, when and by whom, and the personal data note. */
export function aboutSheet(
  locale: Locale,
  facts: { project: string; content: string; downloadedBy: string; at?: Date },
): TabularSheet {
  const t = ABOUT[locale]
  return {
    name: TRANSFER_SHEETS.about[locale],
    header: [t.field, t.value],
    rows: [
      [t.project, facts.project],
      [t.content, facts.content],
      [t.downloaded, formatWib((facts.at ?? new Date()).toISOString())],
      [t.by, facts.downloadedBy],
      [t.note, t.personal],
      [t.reimport, t.reimportBody],
    ],
    widths: [24, 90],
  }
}

type AboutText = Record<
  | 'field'
  | 'value'
  | 'project'
  | 'content'
  | 'downloaded'
  | 'by'
  | 'note'
  | 'personal'
  | 'reimport'
  | 'reimportBody',
  string
>

const ABOUT: Record<Locale, AboutText> = {
  id: {
    field: 'Keterangan',
    value: 'Isi',
    project: 'Proyek',
    content: 'Isi berkas',
    downloaded: 'Diunduh (WIB)',
    by: 'Diunduh oleh',
    note: 'Catatan',
    personal:
      'Berkas ini berisi data pribadi (nama dan email). Simpan dengan aman dan jangan dibagikan di luar tim.',
    reimport: 'Impor ulang',
    reimportBody:
      'Berkas ini bisa diubah lalu diimpor lagi lewat tombol Impor. Kolom yang hanya informasi (misalnya Versi dan Hasil terakhir) tidak ikut diimpor.',
  },
  en: {
    field: 'Item',
    value: 'Value',
    project: 'Project',
    content: 'Contents',
    downloaded: 'Downloaded (WIB)',
    by: 'Downloaded by',
    note: 'Note',
    personal:
      'This file holds personal data (names and emails). Keep it safe and do not share it outside the team.',
    reimport: 'Importing again',
    reimportBody:
      'You can edit this file and import it again with the Import button. Information-only columns (such as Version and Latest result) are not imported.',
  },
}

// ------------------------------------------------------------------------- reading

const plainHeader = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export interface ReadRow<K extends string> {
  /** 1-based row number in the sheet. */
  row: number
  values: Partial<Record<K, string>>
}

/**
 * Rows of one sheet as values keyed by column, matching headers in either language (and
 * the aliases). The header row is the first of the top ten rows that names the required
 * column (the first one unless given) and at least one more; null when the sheet is not
 * one of these.
 */
export function readTransferSheet<K extends string>(
  columns: readonly TransferColumn<K>[],
  rows: string[][],
  required: K | undefined = columns[0]?.key,
): { headerRow: number; columns: K[]; rows: ReadRow<K>[] } | null {
  const lookup = new Map<string, K>()
  for (const c of columns) {
    if (c.readOnly) continue
    for (const name of [c.header.id, c.header.en, c.key, ...(c.aliases ?? [])]) {
      lookup.set(plainHeader(name), c.key)
    }
  }
  for (let index = 0; index < Math.min(rows.length, 10); index += 1) {
    const header = (rows[index] ?? []).map((cell) => lookup.get(plainHeader(cell ?? '')) ?? null)
    const found = new Set(header.filter((key): key is K => key !== null))
    if (!required || !found.has(required) || found.size < 2) continue
    const read: ReadRow<K>[] = []
    rows.slice(index + 1).forEach((cells, offset) => {
      const values: Partial<Record<K, string>> = {}
      header.forEach((key, col) => {
        const text = (cells[col] ?? '').trim()
        if (key && text && values[key] === undefined) values[key] = text
      })
      if (Object.keys(values).length > 0) read.push({ row: index + offset + 2, values })
    })
    return { headerRow: index + 1, columns: [...found], rows: read }
  }
  return null
}

/** "YYYY-MM-DD HH:mm" (WIB, as downloaded), a date only, or an ISO time; null otherwise. */
export function parseWibTime(text: string | null | undefined): string | null {
  const value = text?.trim()
  if (!value) return null
  const wib = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value)
  if (wib) {
    const [, y, m, d, hh = '00', mm = '00', ss = '00'] = wib
    const ms = Date.UTC(+y!, +m! - 1, +d!, +hh, +mm, +ss) - 7 * 3_600_000
    const date = new Date(ms)
    return Number.isNaN(ms) || date.getUTCFullYear() < 2000 ? null : date.toISOString()
  }
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    const ms = Date.parse(value)
    return Number.isNaN(ms) ? null : new Date(ms).toISOString()
  }
  return null
}

/** File name of a download, e.g. testboard-KARIR-skenario-20261202-1405.xlsx (WIB). */
export function transferFileName(
  projectCode: string,
  what: string,
  format: ExportFormat,
  at: Date = new Date(),
): string {
  const stamp = formatWib(at.toISOString()).replace(/[-:]/g, '').replace(' ', '-')
  const code = projectCode.replace(/[^A-Za-z0-9_-]/g, '')
  const name = what
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `testboard-${code}-${name}-${stamp}.${format}`
}

/** A safe name for a file or folder inside a ZIP (no path tricks, kept short). */
export function zipSafeName(name: string, fallback = 'berkas'): string {
  const cleaned = name
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, '-')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120)
  return cleaned || fallback
}

// --------------------------------------------------------------------- import result

export const TRANSFER_ACTIONS = ['CREATE', 'UPDATE', 'UNCHANGED', 'SKIP', 'ERROR'] as const
export type TransferAction = (typeof TRANSFER_ACTIONS)[number]

export interface TransferMessage {
  level: 'error' | 'warning' | 'info'
  /** Stable code, translated by the web (e.g. UNKNOWN_SCENARIO, LINK_NOT_FOUND). */
  code: string
  /** The value it is about, e.g. the unknown code. */
  value?: string
}

export interface TransferPreviewRow {
  sheet: string
  row: number
  action: TransferAction
  /** What the row is, in a few words: "UAT-ADM-001 · Admin menyetujui lowongan". */
  label: string
  messages: TransferMessage[]
}

export interface TransferFileCounts {
  /** Files already in TestBoard, linked again from their link. */
  linked: number
  /** Files read from the ZIP. */
  uploaded: number
  /** Links or paths that could not be found. */
  missing: number
}

export interface TransferPreview {
  kind: TransferImportKind
  /** Hands the checked upload to "Terapkan"; valid for one hour. */
  token: string
  filename: string
  counts: Record<TransferAction, number>
  files: TransferFileCounts
  /** The first rows (TRANSFER_LIMITS.previewRows); counts cover all of them. */
  rows: TransferPreviewRow[]
  /**
   * Fitur the file names that are not recorded in Pengembangan yet (ADR 0030). Their rows are
   * held (SKIP) until someone records them; then the same file is checked again.
   */
  held_features: HeldFeature[]
}

/** A Fitur an import is waiting for: its code and name as the file gives them. */
export interface HeldFeature {
  module_code: string
  name: string
  /** How many rows of the file wait for it. */
  rows: number
}

export interface TransferOutcome {
  kind: TransferImportKind
  counts: Record<TransferAction, number>
  files: TransferFileCounts
}

/**
 * "Terapkan" of a big file (a ZIP with many pictures) can take minutes, longer than the proxy in
 * front of the server waits. When it is not done after a short wait the answer is 202 with this
 * job; the work goes on in the background and the web asks for the job until it ends (v1.12.1).
 */
export interface TransferJob {
  job: string
  state: 'RUNNING' | 'DONE' | 'FAILED'
  /** Rows of the file handled so far, of all of them. */
  done: number
  total: number
  /** Once DONE. */
  outcome?: TransferOutcome
  /** Once FAILED: the error as the API would have answered it. */
  error?: { status: number; code: ApiErrorCode; message: string }
}

export const scenarioImportOptionsSchema = z.object({
  /** New scenarios go to this Fase; "from_file" uses the Fase column when it names one. */
  cycle: z.union([idString, z.literal('none'), z.literal('from_file')]).default('from_file'),
})
export const resultImportOptionsSchema = z
  .object({
    /** ROUTINE = "Tanpa UAT" of each scenario's Fase (ADR 0021); NEW_UAT = one UAT per Fase. */
    destination: z.enum(['ROUTINE', 'NEW_UAT']).default('ROUTINE'),
    uat_name: z.string().trim().min(3).max(200).optional(),
  })
  .refine((value) => value.destination === 'ROUTINE' || Boolean(value.uat_name), {
    path: ['uat_name'],
    message: 'Name the new UAT',
  })
export const bugImportOptionsSchema = z.object({})
export const devItemImportOptionsSchema = z.object({})
export const uatImportOptionsSchema = z.object({})
export const accountImportOptionsSchema = z.object({})

export type ScenarioImportOptions = z.input<typeof scenarioImportOptionsSchema>
export type ResultImportOptions = z.input<typeof resultImportOptionsSchema>
export type TransferImportOptions =
  ScenarioImportOptions | ResultImportOptions | Record<string, never>

export const transferApplySchema = z.object({
  token: z.string().regex(/^[0-9a-f-]{36}$/),
  options: z.record(z.string(), z.unknown()).default({}),
})

export function emptyTransferCounts(): Record<TransferAction, number> {
  return { CREATE: 0, UPDATE: 0, UNCHANGED: 0, SKIP: 0, ERROR: 0 }
}
