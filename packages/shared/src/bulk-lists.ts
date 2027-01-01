import { z } from 'zod'
import { BULK_MAX, type BulkSkipped } from './bulk.js'
import { CYCLE_STATUSES, RUN_STATUSES } from './enums.js'
import { SYSTEM_ROLES, type Permission } from './permissions.js'

/**
 * Bulk add, edit and delete on every list (ADR 0032). Every item goes through the same
 * function as its own button, so the rules cannot differ; an item the rules refuse is
 * skipped with its reason and the others go ahead. At most BULK_MAX items per request: the
 * browser sends a larger selection in steps.
 */

const idString = z.string().regex(/^\d{1,20}$/)
const ids = z.array(idString).min(1).max(BULK_MAX)

/** Project lists whose items can be deleted many at once. */
export const BULK_DELETE_KINDS = [
  'phases',
  'phase_features',
  'dev_features',
  'dev_rows',
  'scenarios',
  'uats',
  'participants',
  'tables',
  'run_cases',
  'executions',
  'defects',
  'public_reports',
  'files',
  'suites',
  'imports',
  'comments',
  'members',
] as const
export type BulkDeleteKind = (typeof BULK_DELETE_KINDS)[number]

/** The permission each list asks for: the same as its single-item delete route. */
export const BULK_DELETE_PERMISSIONS: Record<BulkDeleteKind, Permission> = {
  phases: 'run.write',
  phase_features: 'module.manage',
  dev_features: 'module.manage',
  dev_rows: 'devitem.write',
  scenarios: 'case.archive',
  uats: 'run.write',
  participants: 'run.write',
  tables: 'run.write',
  run_cases: 'run.write',
  executions: 'execution.manage',
  defects: 'defect.delete',
  public_reports: 'run.write',
  files: 'file.upload',
  suites: 'suite.write',
  imports: 'import.manage',
  comments: 'defect.comment',
  members: 'member.manage',
}

/** A refusal as the API or the demo reports it. */
export interface BulkRefusal {
  status: number
  code: string
  message: string
  /** The first detail message, e.g. HAS_ACTIVITY or "Invalid transition ...". */
  detail?: string
}

/**
 * The short reason shown for a skipped item. Routes that name the reason in their details
 * (HAS_ACTIVITY, FEATURE_IN_USE, UATS_NEED_A_PHASE) keep it; generic conflicts get the
 * reason their list means by them.
 */
export function bulkReasonOf(kind: BulkDeleteKind | BulkSiteKind, refusal: BulkRefusal): string {
  const detail = refusal.detail ?? ''
  // The owner account is refused with 403 too, but for its own reason (ADR 0011).
  if (detail === 'PERMANENT_SUPER_ADMIN') return 'PERMANENT_ACCOUNT'
  if (refusal.status === 403) return 'FORBIDDEN'
  if (refusal.status === 404) return 'NOT_FOUND'
  if (detail.startsWith('Invalid transition')) return 'INVALID_TRANSITION'
  if (/^[A-Z][A-Z_]+$/.test(detail)) return detail
  if (refusal.code === 'CONFLICT') {
    const text = refusal.message.toLowerCase()
    if (kind === 'run_cases') return text.includes('result') ? 'HAS_RESULTS' : 'RUN_CLOSED'
    if (kind === 'executions') return 'RUN_LOCKED'
    if (kind === 'files') return 'IN_USE'
    if (kind === 'imports') return 'APPLIED'
    if (kind === 'users') {
      if (text.includes('permanent')) return 'PERMANENT_ACCOUNT'
      if (text.includes('own account')) return 'OWN_ACCOUNT'
      if (text.includes('at least one active super admin')) return 'LAST_SUPER_ADMIN'
    }
  }
  return refusal.code
}

/** Website lists (Administrasi): projects and accounts. */
export const BULK_SITE_KINDS = ['projects', 'users'] as const
export type BulkSiteKind = (typeof BULK_SITE_KINDS)[number]

/** What happened to a handled item. */
export const BULK_OUTCOMES = ['DELETED', 'ARCHIVED', 'RETIRED', 'UNCHANGED'] as const
export type BulkOutcome = (typeof BULK_OUTCOMES)[number]

/** Knock-on effects, summed over the handled items; the dialog names them before deleting. */
export const BULK_EFFECTS = [
  'moved_features',
  'moved_scenarios',
  'moved_uats',
  'moved_problems',
  'moved_results',
  'deleted_scenarios',
  'archived_scenarios',
  'deleted_rows',
  'deleted_uats',
  'deleted_problems',
  'deleted_files',
] as const
export type BulkEffect = (typeof BULK_EFFECTS)[number]

export const bulkDeleteSchema = z.object({
  ids,
  /** Only report what would happen: the server runs the delete and rolls it back. */
  dry_run: z.boolean().optional(),
  options: z
    .object({
      /** Fase: where the contents go (another Fase, or "none" for Belum Masuk Fase). */
      move_to: z.union([idString, z.literal('none')]).optional(),
      /** Fitur in Pengembangan: the Fitur its problems move to; null keeps them without one. */
      problems_to: idString.nullable().optional(),
      /** Fitur folders: the Fase they leave ("none" = Belum Masuk Fase, "all" = every Fase). */
      scope: z.union([idString, z.literal('none'), z.literal('all')]).optional(),
      /** Participants, tables and UAT scenarios belong to this UAT. */
      uat_id: idString.optional(),
      /** Comments belong to this problem. */
      defect_id: idString.optional(),
      /** Projects and accounts: the number the Super Admin typed to confirm. */
      confirm_count: z.number().int().min(1).max(100_000).optional(),
    })
    .strict()
    .optional(),
})
export type BulkDeleteInput = z.input<typeof bulkDeleteSchema>

export interface BulkDeleteResult {
  outcomes: Partial<Record<BulkOutcome, number>>
  effects: Partial<Record<BulkEffect, number>>
  skipped: BulkSkipped[]
}

/** Lists with a bulk edit of their own (scenarios and problems keep their ADR 0013 routes). */
export const BULK_UPDATE_KINDS = ['phases', 'uats', 'participants', 'tables'] as const
export type BulkUpdateKind = (typeof BULK_UPDATE_KINDS)[number]

/** One change at a time, only fields that make sense to change together (mutu.md 12). */
export const bulkUpdateSchema = z.object({
  ids,
  changes: z
    .object({
      /** Fase: PLANNED, ACTIVE, COMPLETED. UAT: PLANNED, ACTIVE, COMPLETED, LOCKED. */
      status_code: z.enum(RUN_STATUSES).optional(),
      /** Participants: their group; null = no group. */
      group_id: idString.nullable().optional(),
      /** Tables: a blocked card signs every device out; false lets it in again. */
      revoked: z.boolean().optional(),
      /** Projects: archived projects stay readable but accept no changes. */
      is_archived: z.boolean().optional(),
      /** Accounts. */
      is_active: z.boolean().optional(),
      system_role: z.enum(['NONE', ...SYSTEM_ROLES]).optional(),
    })
    .strict()
    .refine((value) => Object.keys(value).length === 1, 'One change at a time'),
  options: z.object({ uat_id: idString.optional() }).strict().optional(),
})
export type BulkUpdateInput = z.input<typeof bulkUpdateSchema>
export type BulkChange = keyof NonNullable<BulkUpdateInput['changes']>

/** What each list can change together, and the permission its single edit asks for. */
export const BULK_UPDATE_FIELDS: Record<BulkUpdateKind | BulkSiteKind, readonly BulkChange[]> = {
  phases: ['status_code'],
  uats: ['status_code'],
  participants: ['group_id'],
  tables: ['revoked'],
  projects: ['is_archived'],
  users: ['is_active', 'system_role'],
}

export const BULK_UPDATE_PERMISSIONS: Record<BulkUpdateKind, Permission> = {
  phases: 'run.write',
  uats: 'run.write',
  participants: 'run.write',
  tables: 'run.write',
}

/** A change this list does not take, or a status a Fase cannot have; null when it is fine. */
export function bulkChangeProblem(
  kind: BulkUpdateKind | BulkSiteKind,
  changes: NonNullable<BulkUpdateInput['changes']>,
): string | null {
  const key = Object.keys(changes)[0] as BulkChange | undefined
  if (!key || !BULK_UPDATE_FIELDS[kind].includes(key)) return 'NOT_FOR_THIS_LIST'
  if (kind === 'phases' && changes.status_code === 'LOCKED') return 'NOT_FOR_THIS_LIST'
  return null
}

// ---------------------------------------------------------------- Add many (Tambah Sekaligus)

/** Lists whose Add dialog takes many rows at once; projects are a website list. */
export const BULK_CREATE_KINDS = ['members', 'phases', 'uats', 'suites'] as const
export type BulkCreateKind = (typeof BULK_CREATE_KINDS)[number]
export type BulkCreateList = BulkCreateKind | 'projects'

export const BULK_CREATE_PERMISSIONS: Record<BulkCreateKind, Permission> = {
  members: 'member.manage',
  phases: 'run.write',
  uats: 'run.write',
  suites: 'suite.write',
}

export interface BulkColumn {
  key: string
  /** Header in the template, and the names accepted when reading a pasted or uploaded sheet. */
  header: { id: string; en: string }
  required: boolean
  example: string
  /** What to write, for the Instructions sheet of the template. */
  hint: { id: string; en: string }
}

/**
 * The columns of each template, in order. A pasted block without a header row is read in this
 * order; with a header row (Indonesian or English names) the columns may come in any order.
 */
export const BULK_CREATE_COLUMNS: Record<BulkCreateList, readonly BulkColumn[]> = {
  members: [
    {
      key: 'email',
      header: { id: 'Email', en: 'Email' },
      required: true,
      example: 'nama@contoh.go.id',
      hint: {
        id: 'Email akun yang dimasukkan ke proyek ini.',
        en: 'The e-mail of the account to add to this project.',
      },
    },
    {
      key: 'display_name',
      header: { id: 'Nama untuk Akun Baru', en: 'Name for a New Account' },
      required: false,
      example: 'Nama Lengkap',
      hint: {
        id: 'Isi hanya bila email itu belum punya akun: akun baru dibuat dengan nama ini.',
        en: 'Only for an e-mail without an account yet: a new account is made with this name.',
      },
    },
  ],
  phases: [
    {
      key: 'cycle_code',
      header: { id: 'Kode Fase', en: 'Phase Code' },
      required: true,
      example: 'FASE-4',
      hint: {
        id: 'Kode singkat tanpa spasi. Tidak boleh sama dengan Fase yang sudah ada.',
        en: 'A short code without spaces, different from every existing phase.',
      },
    },
    {
      key: 'title',
      header: { id: 'Nama Fase', en: 'Phase Name' },
      required: true,
      example: 'Fase 4',
      hint: { id: 'Nama yang tampil di layar.', en: 'The name shown on screen.' },
    },
    {
      key: 'status_code',
      header: { id: 'Status', en: 'Status' },
      required: false,
      example: 'Direncanakan',
      hint: {
        id: 'Direncanakan, Berjalan, atau Selesai. Kosong berarti Direncanakan.',
        en: 'Planned, Active or Completed. Empty means Planned.',
      },
    },
    {
      key: 'starts_on',
      header: { id: 'Tanggal Mulai', en: 'Start Date' },
      required: false,
      example: '2027-02-01',
      hint: {
        id: 'Tanggal, misalnya 2027-02-01 atau 01/02/2027. Boleh kosong.',
        en: 'A date such as 2027-02-01 or 01/02/2027 (day first). May be empty.',
      },
    },
    {
      key: 'ends_on',
      header: { id: 'Tanggal Selesai', en: 'End Date' },
      required: false,
      example: '2027-03-31',
      hint: {
        id: 'Tanggal, misalnya 2027-02-01 atau 01/02/2027. Boleh kosong.',
        en: 'A date such as 2027-02-01 or 01/02/2027 (day first). May be empty.',
      },
    },
    {
      key: 'description',
      header: { id: 'Keterangan', en: 'Notes' },
      required: false,
      example: '',
      hint: { id: 'Boleh kosong.', en: 'May be empty.' },
    },
  ],
  uats: [
    {
      key: 'name',
      header: { id: 'Nama UAT', en: 'UAT Name' },
      required: true,
      example: 'UAT Fase 4',
      hint: { id: 'Nama acara uji.', en: 'The name of the test event.' },
    },
    {
      key: 'cycle_code',
      header: { id: 'Kode Fase', en: 'Phase Code' },
      required: true,
      example: 'FASE-4',
      hint: { id: 'Kode Fase yang sudah ada.', en: 'The code of an existing phase.' },
    },
    {
      key: 'feature_codes',
      header: { id: 'Kode Fitur', en: 'Feature Codes' },
      required: false,
      example: 'KH-DEV-019, KH-DEV-020',
      hint: {
        id: 'Kode Fitur yang diuji, dipisah koma. Kosong berarti semua folder Fitur di Fase itu.',
        en: 'The features to test, separated by commas. Empty means every feature folder of that phase.',
      },
    },
    {
      key: 'starts_at',
      header: { id: 'Mulai', en: 'Starts' },
      required: false,
      example: '2027-02-10 09:00',
      hint: {
        id: 'Tanggal dan jam WIB, misalnya 2027-02-10 09:00. Boleh kosong.',
        en: 'Date and time in Jakarta time (WIB), such as 2027-02-10 09:00. May be empty.',
      },
    },
    {
      key: 'ends_at',
      header: { id: 'Selesai', en: 'Ends' },
      required: false,
      example: '2027-02-11 16:00',
      hint: {
        id: 'Tanggal dan jam WIB, misalnya 2027-02-10 09:00. Boleh kosong.',
        en: 'Date and time in Jakarta time (WIB), such as 2027-02-10 09:00. May be empty.',
      },
    },
  ],
  suites: [
    {
      key: 'name',
      header: { id: 'Nama Kelompok', en: 'Group Name' },
      required: true,
      example: 'Alur Pendaftaran',
      hint: {
        id: 'Nama kelompok skenario. Tidak boleh sama dengan kelompok yang sudah ada.',
        en: 'The name of the scenario group, different from every existing group.',
      },
    },
    {
      key: 'module_code',
      header: { id: 'Kode Fitur', en: 'Feature Code' },
      required: false,
      example: 'KH-DEV-001',
      hint: {
        id: 'Kode Fitur yang sudah ada. Boleh kosong.',
        en: 'The code of an existing feature. May be empty.',
      },
    },
    {
      key: 'reference_document',
      header: { id: 'Dokumen Acuan', en: 'Reference Document' },
      required: false,
      example: 'Dokumen Kebutuhan Karirhub',
      hint: { id: 'Boleh kosong.', en: 'May be empty.' },
    },
    {
      key: 'reference_version',
      header: { id: 'Versi Dokumen', en: 'Document Version' },
      required: false,
      example: '1.0',
      hint: { id: 'Boleh kosong.', en: 'May be empty.' },
    },
  ],
  projects: [
    {
      key: 'project_code',
      header: { id: 'Kode Proyek', en: 'Project Code' },
      required: true,
      example: 'KARIRHUB',
      hint: {
        id: 'Kode singkat tanpa spasi. Tidak boleh sama dengan proyek yang sudah ada.',
        en: 'A short code without spaces, different from every existing project.',
      },
    },
    {
      key: 'name',
      header: { id: 'Nama Proyek', en: 'Project Name' },
      required: true,
      example: 'Karirhub',
      hint: { id: 'Nama yang tampil di layar.', en: 'The name shown on screen.' },
    },
    {
      key: 'description',
      header: { id: 'Keterangan', en: 'Notes' },
      required: false,
      example: '',
      hint: { id: 'Boleh kosong.', en: 'May be empty.' },
    },
  ],
}

/** The most rows one Add Many sends; the template is for lists, not for migrations. */
export const BULK_CREATE_MAX = 200

const cell = z.string().max(5000)

export const bulkCreateSchema = z.object({
  /** One object per row, keyed by the column keys above; empty cells are left out or "". */
  rows: z.array(z.record(z.string(), cell)).min(1).max(BULK_CREATE_MAX),
  /** Only check: report what each row would do, without adding anything. */
  dry_run: z.boolean().optional(),
})
export type BulkCreateInput = z.input<typeof bulkCreateSchema>

export interface BulkCreateRowResult {
  /** 1-based row number in what was sent (the header row is not counted). */
  row: number
  outcome: 'CREATED' | 'SKIPPED'
  /** The code or name of what was (or would be) added. */
  label: string
  reason?: string
  field?: string
}

export interface BulkCreateResult {
  created: number
  rows: BulkCreateRowResult[]
}

// ---------------------------------------------------------------- Reading cells

/** Status words a person may type in the template, in Indonesian or English. */
const STATUS_WORDS: Record<string, string> = {
  direncanakan: 'PLANNED',
  rencana: 'PLANNED',
  planned: 'PLANNED',
  berjalan: 'ACTIVE',
  aktif: 'ACTIVE',
  active: 'ACTIVE',
  selesai: 'COMPLETED',
  completed: 'COMPLETED',
  done: 'COMPLETED',
}

/** A typed status (words or codes); undefined when the cell is empty, the text when unknown. */
export function statusFromCell(value: string | undefined): string | undefined {
  const text = value?.trim() ?? ''
  if (text === '') return undefined
  return STATUS_WORDS[text.toLocaleLowerCase('id')] ?? text.toUpperCase()
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * A date typed or pasted from Excel: 2027-02-01, 01/02/2027 (day first, as in Indonesia) or an
 * Excel serial number. Returns YYYY-MM-DD, undefined for an empty cell and null when it cannot
 * be read.
 */
export function dateFromCell(value: string | undefined): string | null | undefined {
  const text = value?.trim() ?? ''
  if (text === '') return undefined
  let year: number
  let month: number
  let day: number
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  const local = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else if (local) {
    day = Number(local[1])
    month = Number(local[2])
    year = Number(local[3])
  } else if (/^\d{5}(\.\d+)?$/.test(text)) {
    // Excel counts days from 1899-12-30 (its 1900 leap-year bug is already in the offset).
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(text)) * 86_400_000)
    year = date.getUTCFullYear()
    month = date.getUTCMonth() + 1
    day = date.getUTCDate()
  } else {
    return null
  }
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

/**
 * A date with an optional time (2027-02-10 09:00, 10/02/2027 09.00, or an Excel serial with a
 * fraction), read as Jakarta time (UTC+7) and returned as an ISO instant; undefined when empty,
 * null when it cannot be read.
 */
export function dateTimeFromCell(value: string | undefined): string | null | undefined {
  const text = value?.trim() ?? ''
  if (text === '') return undefined
  let datePart: string
  let hours: number
  let minutes: number
  const serial = /^(\d{5})(\.\d+)?$/.exec(text)
  if (serial) {
    const fraction = Number(`0${serial[2] ?? ''}`)
    const total = Math.round(fraction * 24 * 60)
    hours = Math.floor(total / 60)
    minutes = total % 60
    datePart = serial[1] ?? ''
  } else {
    const split = /^(\S+)(?:\s+(\d{1,2})[:.](\d{2}))?$/.exec(text)
    if (!split) return null
    datePart = split[1] ?? ''
    hours = split[2] ? Number(split[2]) : 0
    minutes = split[3] ? Number(split[3]) : 0
  }
  const date = dateFromCell(datePart)
  if (!date || hours > 23 || minutes > 59) return null
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d, hours - 7, minutes)).toISOString()
}

// ---------------------------------------------------------------- Rows of an Add Many

/** One row as the server (and the demo) will add it. */
export interface BulkRow {
  /** 1-based, as sent. */
  row: number
  /** The code or name shown in the preview. */
  label: string
  /** Trimmed cells: codes upper-cased, e-mail lower-cased, dates YYYY-MM-DD, times ISO. */
  values: Record<string, string>
  /** Why the row cannot be added as it stands. */
  problem?: { reason: string; field: string }
}

const LABEL_KEY: Record<BulkCreateList, string> = {
  members: 'email',
  phases: 'cycle_code',
  uats: 'name',
  suites: 'name',
  projects: 'project_code',
}

const UPPER = new Set(['cycle_code', 'project_code', 'module_code', 'feature_codes'])
const DATES = new Set(['starts_on', 'ends_on'])
const TIMES = new Set(['starts_at', 'ends_at'])

/** Two rows that would add the same thing: the same code, e-mail or name. */
function duplicateKey(list: BulkCreateList, values: Record<string, string>): string {
  switch (list) {
    case 'members':
      return values.email ?? ''
    case 'phases':
      return values.cycle_code ?? ''
    case 'projects':
      return values.project_code ?? ''
    case 'uats':
      // A code has no spaces, so "code name" cannot be mistaken for another pair.
      return `${values.cycle_code ?? ''} ${(values.name ?? '').toLocaleLowerCase('id')}`
    case 'suites':
      return (values.name ?? '').toLocaleLowerCase('id')
  }
}

/**
 * Reads the rows of an Add Many the same way everywhere: required cells, statuses, dates and
 * twins inside the batch. Whether a code is already taken is left to the single create.
 */
export function prepareBulkRows(
  list: BulkCreateList,
  rows: readonly Record<string, string>[],
): BulkRow[] {
  const columns = BULK_CREATE_COLUMNS[list]
  const seen = new Set<string>()
  return rows.map((raw, index) => {
    const values: Record<string, string> = {}
    let problem: BulkRow['problem']
    const flag = (reason: string, field: string) => {
      problem ??= { reason, field }
    }
    for (const column of columns) {
      let text = (raw[column.key] ?? '').replace(/\s+/g, ' ').trim()
      if (column.key === 'email') text = text.toLowerCase()
      if (UPPER.has(column.key)) text = text.toUpperCase()
      if (text === '') {
        if (column.required) flag('REQUIRED', column.key)
        continue
      }
      if (column.key === 'status_code') {
        const status = statusFromCell(text) ?? ''
        if (!(CYCLE_STATUSES as readonly string[]).includes(status))
          flag('INVALID_STATUS', column.key)
        text = status
      } else if (DATES.has(column.key)) {
        const date = dateFromCell(text)
        if (!date) flag('INVALID_DATE', column.key)
        text = date ?? text
      } else if (TIMES.has(column.key)) {
        const time = dateTimeFromCell(text)
        if (!time) flag('INVALID_DATE', column.key)
        text = time ?? text
      }
      values[column.key] = text
    }
    const start = values.starts_on ?? values.starts_at
    const end = values.ends_on ?? values.ends_at
    if (!problem && start && end && end < start) {
      flag('END_BEFORE_START', values.ends_on ? 'ends_on' : 'ends_at')
    }
    if (!problem) {
      const key = duplicateKey(list, values)
      if (seen.has(key)) flag('DUPLICATE', LABEL_KEY[list])
      seen.add(key)
    }
    return { row: index + 1, label: values[LABEL_KEY[list]] ?? '', values, problem }
  })
}

/**
 * The Fitur codes of a UAT row: "KH-DEV-019, KH-DEV-020". Commas, semicolons, spaces and line
 * breaks all separate them (a code never holds a space, and line breaks inside a cell arrive here
 * already turned into spaces).
 */
export function featureCodesOf(value: string | undefined): string[] {
  return [
    ...new Set(
      (value ?? '')
        .split(/[\s,;]+/)
        .map((code) => code.trim())
        .filter(Boolean),
    ),
  ]
}

/** The reason shown for a row the single create refused (the demo and the API alike). */
export function bulkCreateReasonOf(refusal: BulkRefusal): string {
  if (refusal.status === 403) return 'FORBIDDEN'
  if (refusal.status === 409) return 'EXISTS'
  const detail = refusal.detail ?? ''
  if (/^[A-Z][A-Z_]+$/.test(detail)) return detail
  return refusal.status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR'
}
