import { z } from 'zod'
import type { IdString } from './api.js'
import { codeFromLabel } from './code-labels.js'
import { longDateId } from './event.js'
import { codeSchema } from './schemas.js'
import type { ModuleRef, ResultCounts } from './workshop.js'

/**
 * Pengembangan (ADR 0029, ADR 0030): the first parent of the project. It lists every Fitur,
 * the very Fitur that sits in a Fase, with the rows of the team's progress workbook ("Update
 * Progress Pengembangan"). Each row belongs to one Fitur; a Fitur may have several rows (one
 * per release). The workbook's Phase is a label only: a Fitur joins a Fase from here, in any
 * number of Fase. Progres and Dev % are typed by the team; QA % and UAT % come from the
 * Fitur's test results once it has scenarios.
 */

export const DEV_STAGES = ['BACKLOG', 'DEVELOPMENT', 'PRODUCTION'] as const
export type DevStage = (typeof DEV_STAGES)[number]

export const DEV_STATUSES = [
  'TODO',
  'ON_PROGRESS',
  'DONE_DEV',
  'QA',
  'UAT',
  'WAITING_RELEASE',
  'ON_HOLD',
  'BUG_FIXING',
  'PRODUCTION',
] as const
export type DevStatus = (typeof DEV_STATUSES)[number]

export const DEV_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const
export type DevPriority = (typeof DEV_PRIORITIES)[number]

/**
 * The words of the workbook's own drop-down lists. Downloads write these, so a downloaded
 * file still fits the team's workbook; imports read them, the codes and both languages.
 */
export const DEV_WORKBOOK_TERMS = {
  stage: { BACKLOG: 'Backlog', DEVELOPMENT: 'Development', PRODUCTION: 'Production' },
  status: {
    TODO: 'Todo',
    ON_PROGRESS: 'On Progress',
    DONE_DEV: 'Done Dev',
    QA: 'QA',
    UAT: 'UAT',
    WAITING_RELEASE: 'Waiting for Release',
    ON_HOLD: 'On Hold',
    BUG_FIXING: 'Bug Fixing',
    PRODUCTION: 'Production',
  },
  priority: { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' },
} as const satisfies {
  stage: Record<DevStage, string>
  status: Record<DevStatus, string>
  priority: Record<DevPriority, string>
}

/** Other ways people write the same value in a spreadsheet. */
const EXTRA_TERMS: Record<keyof typeof DEV_WORKBOOK_TERMS, Record<string, string>> = {
  stage: { dev: 'DEVELOPMENT', prod: 'PRODUCTION', live: 'PRODUCTION', rilis: 'PRODUCTION' },
  status: {
    'to do': 'TODO',
    'in progress': 'ON_PROGRESS',
    progress: 'ON_PROGRESS',
    'done development': 'DONE_DEV',
    'waiting release': 'WAITING_RELEASE',
    hold: 'ON_HOLD',
    bugfix: 'BUG_FIXING',
    'bug fix': 'BUG_FIXING',
    prod: 'PRODUCTION',
    live: 'PRODUCTION',
  },
  priority: { urgent: 'CRITICAL', segera: 'CRITICAL' },
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const LABEL_GROUP = { stage: 'devStage', status: 'devStatus', priority: 'devPriority' } as const

/** A stage, status or priority from a cell: the workbook word, a label or the code; else null. */
export function devCodeFromText<G extends keyof typeof DEV_WORKBOOK_TERMS>(
  group: G,
  text: string | null | undefined,
): keyof (typeof DEV_WORKBOOK_TERMS)[G] | null {
  if (!text?.trim()) return null
  const wanted = plain(text)
  for (const [code, term] of Object.entries(DEV_WORKBOOK_TERMS[group])) {
    if (plain(term) === wanted || plain(code) === wanted) {
      return code as keyof (typeof DEV_WORKBOOK_TERMS)[G]
    }
  }
  const extra = EXTRA_TERMS[group][wanted]
  if (extra) return extra as keyof (typeof DEV_WORKBOOK_TERMS)[G]
  return codeFromLabel(LABEL_GROUP[group], text) as keyof (typeof DEV_WORKBOOK_TERMS)[G] | null
}

// ---- Values written in cells ------------------------------------------------------------

const MONTHS: Record<string, number> = {
  januari: 1,
  january: 1,
  jan: 1,
  februari: 2,
  february: 2,
  feb: 2,
  maret: 3,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  june: 6,
  jun: 6,
  juli: 7,
  july: 7,
  jul: 7,
  agustus: 8,
  august: 8,
  agu: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  october: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  desember: 12,
  december: 12,
  des: 12,
  dec: 12,
}

const validDate = (y: number, m: number, d: number): string | null => {
  const date = new Date(Date.UTC(y, m - 1, d))
  if (
    y < 2000 ||
    y > 2100 ||
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null
  }
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * "Update Terakhir" as YYYY-MM-DD: a date cell ("2026-09-24" or with a time), "24/09/2026",
 * "24-09-2026" or "24 September 2026" (Indonesian or English month); null when not a date.
 */
export function parseDevDate(text: string | null | undefined): string | null {
  const value = text?.trim()
  if (!value) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(value)
  if (iso) return validDate(+iso[1]!, +iso[2]!, +iso[3]!)
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value)
  if (dmy) return validDate(+dmy[3]!, +dmy[2]!, +dmy[1]!)
  const words = /^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})$/.exec(value)
  if (words) {
    const month = MONTHS[words[2]!.toLowerCase()]
    return month ? validDate(+words[3]!, month, +words[1]!) : null
  }
  return null
}

/**
 * "Target Selesai" is kept as the team wrote it ("Desember 2026", "Q4 2026"); a date cell
 * becomes "20 Juli 2026".
 */
export function devTargetText(text: string | null | undefined): string | null {
  const value = text?.trim()
  if (!value) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(value)
  if (iso && validDate(+iso[1]!, +iso[2]!, +iso[3]!)) return longDateId(value)
  return value.slice(0, 100)
}

/** A percentage from a cell: "80", "80.5", "80,5", "80%"; null when empty or not 0-100. */
export function parseDevPercent(text: string | null | undefined): number | null | 'INVALID' {
  const value = text?.trim()
  if (!value) return null
  const cleaned = value.replace(/%$/, '').trim().replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return 'INVALID'
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n < 0 || n > 100) return 'INVALID'
  return Math.round(n * 100) / 100
}

/** The item code of a cell, as stored (upper case), or null when it cannot be a code. */
export function devItemCode(text: string | null | undefined): string | null {
  const value = text?.trim().toUpperCase() ?? ''
  return /^[A-Z0-9][A-Z0-9_.-]{0,39}$/.test(value) ? value : null
}

/** The next free code after the highest one: KH-DEV-022 -> KH-DEV-023; DEV-001 at first. */
export function nextDevCode(codes: readonly string[]): string {
  let best: { prefix: string; n: number; width: number } | null = null
  for (const code of codes) {
    const match = /^(.*?)(\d+)$/.exec(code)
    if (!match) continue
    const n = Number(match[2])
    if (!best || n > best.n) best = { prefix: match[1] ?? '', n, width: match[2]!.length }
  }
  if (!best) return 'DEV-001'
  const taken = new Set(codes.map((c) => c.toUpperCase()))
  let n = best.n + 1
  let next = `${best.prefix}${String(n).padStart(best.width, '0')}`
  while (taken.has(next.toUpperCase())) {
    n += 1
    next = `${best.prefix}${String(n).padStart(best.width, '0')}`
  }
  return next
}

/** "Fase 2" before "Fase 10"; rows without a Phase last. */
export function comparePhaseLabels(a: string | null, b: string | null): number {
  if (a === b) return 0
  if (!a) return 1
  if (!b) return -1
  return a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' })
}

/** Rows in the workbook's order: by Phase, then by ID (KH-DEV-002 before KH-DEV-010). */
export function compareDevRows(
  a: { phase_label: string | null; code: string },
  b: { phase_label: string | null; code: string },
): number {
  const phaseOf = (label: string | null) => label?.trim() || null
  return (
    comparePhaseLabels(phaseOf(a.phase_label), phaseOf(b.phase_label)) ||
    a.code.localeCompare(b.code, 'id', { numeric: true, sensitivity: 'base' })
  )
}

/** Newest first: the latest Update Terakhir, then the latest edit, then the higher ID. */
export function compareNewestRows(
  a: { last_update_on: string | null; updated_at: string; code: string },
  b: { last_update_on: string | null; updated_at: string; code: string },
): number {
  if (a.last_update_on !== b.last_update_on) {
    if (!a.last_update_on) return 1
    if (!b.last_update_on) return -1
    return a.last_update_on < b.last_update_on ? 1 : -1
  }
  if (a.updated_at !== b.updated_at) return a.updated_at < b.updated_at ? 1 : -1
  return b.code.localeCompare(a.code, 'id', { numeric: true, sensitivity: 'base' })
}

/**
 * How a workbook row finds its Fitur by name (ADR 0030): upper and lower case and the spaces
 * do not count. Migration 0023 uses the same rule in SQL.
 */
export function featureNameKey(name: string): string {
  return name.normalize('NFKC').toLocaleLowerCase('id').replace(/\s+/g, ' ').trim()
}

// ---- Input ----------------------------------------------------------------------------------

const idString = z.string().regex(/^\d{1,20}$/)
const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => (value.trim() === '' ? null : value.trim()))
    .nullable()
    .optional()
const percent = z
  .number()
  .min(0)
  .max(100)
  .transform((n) => Math.round(n * 100) / 100)
  .nullable()
  .optional()

const devRowFields = {
  code: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, 'Use letters, numbers, dot, dash or underscore')
    .transform((value) => value.toUpperCase()),
  phase_label: optionalText(60),
  release_label: optionalText(100),
  product_owner: optionalText(150),
  priority: z.enum(DEV_PRIORITIES).nullable().optional(),
  stage: z.enum(DEV_STAGES),
  status: z.enum(DEV_STATUSES),
  progress_pct: percent,
  dev_pct: percent,
  qa_pct: percent,
  uat_pct: percent,
  target_text: optionalText(100),
  follow_up: optionalText(500),
  last_update_on: z.iso.date().nullable().optional(),
}

/** A progress row of one Fitur ("Tambah Progres"). */
export const devRowCreateSchema = z.object({
  module_id: idString,
  ...devRowFields,
  stage: devRowFields.stage.default('BACKLOG'),
  status: devRowFields.status.default('TODO'),
})
export type DevRowCreateInput = z.input<typeof devRowCreateSchema>

/** A change to a row; another module_id moves the row to that Fitur. */
export const devRowUpdateSchema = z
  .object({ module_id: idString, ...devRowFields })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')
export type DevRowUpdateInput = z.input<typeof devRowUpdateSchema>

/** "Tambah Fitur" in Pengembangan, and "Catat di Pengembangan" from an import preview. */
export const devFeatureRecordSchema = z.object({
  features: z
    .array(
      z.object({
        module_code: codeSchema(40),
        name: z.string().trim().min(1).max(200),
        description: optionalText(5000),
      }),
    )
    .min(1)
    .max(100),
})
export type DevFeatureRecordInput = z.input<typeof devFeatureRecordSchema>

/** "Tampilkan di Publik" for one Fitur or many at once. */
export const devPublicSchema = z.object({
  module_ids: z.array(idString).min(1).max(1000),
  dev_public: z.boolean(),
})
export type DevPublicInput = z.input<typeof devPublicSchema>

/**
 * The columns of the public progress table, in the workbook's order (ADR 0035). An admin
 * switches each of them on or off. The Fitur's name always shows, and Tindak Lanjut (the team's
 * own notes) is not on the list, so it can never be shown.
 */
export const DEV_PUBLIC_COLUMNS = [
  'code',
  'phase',
  'release',
  'owner',
  'priority',
  'stage',
  'status',
  'progress',
  'target',
  'dev',
  'qa',
  'uat',
  'updated',
] as const
export type DevPublicColumn = (typeof DEV_PUBLIC_COLUMNS)[number]

/** What the public sees until an admin chooses: the owner's choice of 2027-01-02. */
export const DEV_PUBLIC_DEFAULT: readonly DevPublicColumn[] = [
  'code',
  'phase',
  'release',
  'stage',
  'status',
  'progress',
  'target',
  'dev',
  'qa',
  'uat',
]

/** Columns about people and the team's own choices: switched on with care. */
export const DEV_PUBLIC_INTERNAL: readonly DevPublicColumn[] = ['owner', 'priority']

/** "Atur Kolom": the columns to show; an empty list leaves the names only. */
export const devPublicColumnsSchema = z.object({
  columns: z
    .array(z.enum(DEV_PUBLIC_COLUMNS))
    .max(DEV_PUBLIC_COLUMNS.length)
    .transform((columns) => devPublicColumns(columns)),
})
export type DevPublicColumnsInput = z.input<typeof devPublicColumnsSchema>
export interface DevPublicColumnsDto {
  columns: DevPublicColumn[]
}

/** Known columns only, each once, in the workbook's order. */
export function devPublicColumns(columns: readonly string[]): DevPublicColumn[] {
  return DEV_PUBLIC_COLUMNS.filter((column) => columns.includes(column))
}

// ---- Output ---------------------------------------------------------------------------------

/** One row of the progress workbook, owned by one Fitur. */
export interface DevRowDto {
  id: IdString
  module_id: IdString
  code: string
  phase_label: string | null
  release_label: string | null
  product_owner: string | null
  priority: DevPriority | null
  stage: DevStage
  status: DevStatus
  progress_pct: number | null
  dev_pct: number | null
  /** As typed; shown until the Fitur has a result of that kind. */
  qa_pct: number | null
  uat_pct: number | null
  target_text: string | null
  follow_up: string | null
  last_update_on: string | null
  updated_at: string
}

/** The scenarios of a Fitur with each one's latest result. */
export interface DevTests {
  /** Its scenarios that are not archived. */
  scenarios: number
  /** Each scenario's latest result without a UAT ("Tanpa UAT"). */
  qa: ResultCounts
  /** Each scenario's latest result in a UAT. */
  uat: ResultCounts
}

/** A Fitur in Pengembangan: the same Fitur as in its Fase, with its progress rows. */
export interface DevFeatureDto {
  module: ModuleRef & { description: string | null }
  /** Shown in Progres Pengembangan on the public home page. */
  dev_public: boolean
  /** Newest first (compareNewestRows). */
  rows: DevRowDto[]
  tests: DevTests
  /** The Fase where the Fitur has a folder, in the project's order; id null = "Belum masuk fase". */
  phases: { id: IdString | null; title: string | null }[]
}

/**
 * QA % or UAT % as shown. Once the Fitur has at least one result of that kind (QA: without a
 * UAT, UAT: in a UAT) it is worked out: scenarios whose latest result is PASSED, out of all
 * its scenarios. Until then the team's own number in the row is shown.
 */
export interface DevPercent {
  value: number | null
  auto: boolean
  passed: number
  total: number
}

export function devPercent(
  row: Pick<DevRowDto, 'qa_pct' | 'uat_pct'> | null,
  tests: DevTests,
  which: 'qa' | 'uat',
): DevPercent {
  const total = tests.scenarios
  const { passed, tried } = tests[which]
  if (total > 0 && tried > 0) {
    return { value: Math.round((passed / total) * 100), auto: true, passed, total }
  }
  const typed = row ? (which === 'qa' ? row.qa_pct : row.uat_pct) : null
  return { value: typed, auto: false, passed: 0, total: 0 }
}

/** The row the Fitur is known by now: its newest one, or null while it has none. */
export function latestDevRow(feature: Pick<DevFeatureDto, 'rows'>): DevRowDto | null {
  return feature.rows[0] ?? null
}

/**
 * The Phase folders a Fitur sits in: every Phase its rows name, in order; the folder without
 * a Phase (null) when no row names one or the Fitur has no row yet.
 */
export function devFeaturePhaseLabels(feature: Pick<DevFeatureDto, 'rows'>): (string | null)[] {
  const labels = [
    ...new Set(
      feature.rows.map((r) => r.phase_label?.trim()).filter((l): l is string => Boolean(l)),
    ),
  ].sort(comparePhaseLabels)
  return labels.length > 0 ? labels : [null]
}

/** The Fitur in the workbook's order: by their first row, Fitur without a row last by name. */
export function compareDevFeatures(a: DevFeatureDto, b: DevFeatureDto): number {
  const first = (f: DevFeatureDto) => [...f.rows].sort(compareDevRows)[0] ?? null
  const fa = first(a)
  const fb = first(b)
  if (fa && fb) return compareDevRows(fa, fb) || a.module.name.localeCompare(b.module.name, 'id')
  if (fa) return -1
  if (fb) return 1
  return a.module.name.localeCompare(b.module.name, 'id', { numeric: true, sensitivity: 'base' })
}

/**
 * The Phase folders of the menu, in order, each with its Fitur (devFeaturePhaseLabels).
 */
export function devPhaseGroups(
  features: readonly DevFeatureDto[],
): { label: string | null; features: DevFeatureDto[] }[] {
  const groups = new Map<string | null, DevFeatureDto[]>()
  for (const feature of [...features].sort(compareDevFeatures)) {
    for (const label of devFeaturePhaseLabels(feature)) {
      groups.set(label, [...(groups.get(label) ?? []), feature])
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => comparePhaseLabels(a, b))
    .map(([label, list]) => ({ label, features: list }))
}

/** What each public column holds; a column that is off is not sent at all (ADR 0035). */
export interface PublicDevValues {
  code: string
  phase: string | null
  release: string | null
  owner: string | null
  priority: DevPriority | null
  stage: DevStage
  status: DevStatus
  progress: number | null
  target: string | null
  dev: number | null
  qa: number | null
  uat: number | null
  updated: string | null
}

/** A Fitur on the public home page: its name and the columns an admin switched on. */
export type PublicDevFeatureDto = { name: string } & Partial<PublicDevValues>

/** One project's Progres Pengembangan for the public: only the Fitur an admin switched on. */
export interface PublicDevProjectDto {
  project: { code: string; name: string }
  /** The columns shown, in the workbook's order. */
  columns: DevPublicColumn[]
  /** Fitur per stage; null while the stage itself is not shown. */
  counts: Record<DevStage, number> | null
  /** In the order of their IDs, as in the workbook. */
  features: PublicDevFeatureDto[]
}

/**
 * The public progress table of one project, or null when it has nothing to show. Everything the
 * public may read is picked here, column by column, for the server and the demo alike: each Fitur
 * that is switched on, by its newest row (ADR 0030, ADR 0035).
 */
export function publicDevProject(
  project: { code: string; name: string },
  chosen: readonly DevPublicColumn[],
  features: readonly DevFeatureDto[],
): PublicDevProjectDto | null {
  const shown = features
    .filter((feature) => feature.dev_public)
    .flatMap((feature) => {
      const row = latestDevRow(feature)
      return row ? [{ feature, row }] : []
    })
    .sort((a, b) =>
      a.row.code.localeCompare(b.row.code, 'id', { numeric: true, sensitivity: 'base' }),
    )
  if (shown.length === 0) return null
  const columns = devPublicColumns(chosen)
  const counts = Object.fromEntries(DEV_STAGES.map((s) => [s, 0])) as Record<DevStage, number>
  for (const { row } of shown) counts[row.stage] += 1
  return {
    project: { code: project.code, name: project.name },
    columns,
    counts: columns.includes('stage') ? counts : null,
    features: shown.map(({ feature, row }) => {
      const values: PublicDevValues = {
        code: row.code,
        phase: row.phase_label?.trim() || null,
        release: row.release_label,
        owner: row.product_owner,
        priority: row.priority,
        stage: row.stage,
        status: row.status,
        progress: row.progress_pct,
        target: row.target_text,
        dev: row.dev_pct,
        qa: devPercent(row, feature.tests, 'qa').value,
        uat: devPercent(row, feature.tests, 'uat').value,
        updated: row.last_update_on,
      }
      return {
        name: feature.module.name,
        ...Object.fromEntries(columns.map((column) => [column, values[column]])),
      }
    }),
  }
}
