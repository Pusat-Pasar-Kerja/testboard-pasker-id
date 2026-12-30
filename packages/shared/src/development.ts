import { z } from 'zod'
import type { IdString } from './api.js'
import { codeFromLabel } from './code-labels.js'
import { longDateId } from './event.js'
import { emptyCounts, type ModuleRef, type ResultCounts } from './workshop.js'

/**
 * Pengembangan (ADR 0029): the rows of the team's progress workbook ("Update Progress
 * Pengembangan"). Each row heads one or more features (Fitur) in any Fase; its Phase is a
 * label only and binds nothing. Progres and Dev % are typed by the team; QA % and UAT % come
 * from the test results of the linked features once they have scenarios.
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

/** Items in the workbook's order: by Phase, then by code (KH-DEV-002 before KH-DEV-010). */
export function compareDevItems(
  a: { phase_label: string | null; code: string },
  b: { phase_label: string | null; code: string },
): number {
  const phaseOf = (label: string | null) => label?.trim() || null
  return (
    comparePhaseLabels(phaseOf(a.phase_label), phaseOf(b.phase_label)) ||
    a.code.localeCompare(b.code, 'id', { numeric: true, sensitivity: 'base' })
  )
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

const devItemFields = {
  code: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, 'Use letters, numbers, dot, dash or underscore')
    .transform((value) => value.toUpperCase()),
  phase_label: optionalText(60),
  title: z.string().trim().min(1).max(255),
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

export const devItemCreateSchema = z.object({
  ...devItemFields,
  stage: devItemFields.stage.default('BACKLOG'),
  status: devItemFields.status.default('TODO'),
  /** Features (Fitur) this row heads. */
  module_ids: z.array(idString).max(200).default([]),
})
export type DevItemCreateInput = z.input<typeof devItemCreateSchema>

export const devItemUpdateSchema = z
  .object(devItemFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')
export type DevItemUpdateInput = z.input<typeof devItemUpdateSchema>

export const devItemFeaturesSchema = z.object({ module_ids: z.array(idString).max(200) })
export type DevItemFeaturesInput = z.input<typeof devItemFeaturesSchema>

// ---- Output ---------------------------------------------------------------------------------

/** One linked feature with its scenarios and their latest results. */
export interface DevItemFeatureDto {
  module: ModuleRef
  /** Its scenarios that are not archived. */
  scenarios: number
  /** Each scenario's latest result without a UAT ("Tanpa UAT"). */
  qa: ResultCounts
  /** Each scenario's latest result in a UAT. */
  uat: ResultCounts
  /** The Fase where the feature has a folder; id null = "Belum masuk fase". */
  phases: { id: IdString | null; title: string | null }[]
}

export interface DevItemDto {
  id: IdString
  code: string
  phase_label: string | null
  title: string
  release_label: string | null
  product_owner: string | null
  priority: DevPriority | null
  stage: DevStage
  status: DevStatus
  progress_pct: number | null
  dev_pct: number | null
  /** As typed; shown until the linked features have a result of that kind. */
  qa_pct: number | null
  uat_pct: number | null
  target_text: string | null
  follow_up: string | null
  last_update_on: string | null
  features: DevItemFeatureDto[]
  /** All scenarios of the linked features together. */
  tests: { scenarios: number; qa: ResultCounts; uat: ResultCounts }
  updated_at: string
}

/**
 * QA % or UAT % as shown. Once the linked features have at least one result of that kind
 * (QA: without a UAT, UAT: in a UAT) it is worked out: scenarios whose latest result is
 * PASSED, out of all their scenarios. Until then the team's own number is shown.
 */
export interface DevPercent {
  value: number | null
  auto: boolean
  passed: number
  total: number
}

export function devPercent(
  item: Pick<DevItemDto, 'qa_pct' | 'uat_pct' | 'tests'>,
  which: 'qa' | 'uat',
): DevPercent {
  const total = item.tests.scenarios
  const { passed, tried } = item.tests[which]
  if (total > 0 && tried > 0) {
    return { value: Math.round((passed / total) * 100), auto: true, passed, total }
  }
  return { value: which === 'qa' ? item.qa_pct : item.uat_pct, auto: false, passed: 0, total: 0 }
}

/** The sum of the features' counts (each scenario belongs to one feature). */
export function sumDevTests(features: readonly DevItemFeatureDto[]): DevItemDto['tests'] {
  const add = (into: ResultCounts, from: ResultCounts) => {
    into.total += from.total
    into.tried += from.tried
    into.passed += from.passed
    into.failed += from.failed
    into.blocked += from.blocked
    into.skipped += from.skipped
  }
  const tests = { scenarios: 0, qa: emptyCounts(), uat: emptyCounts() }
  for (const f of features) {
    tests.scenarios += f.scenarios
    add(tests.qa, f.qa)
    add(tests.uat, f.uat)
  }
  return tests
}

/** The Phase groups of the menu, in order, with their items. */
export function devPhaseGroups<T extends { phase_label: string | null; code: string }>(
  items: readonly T[],
): { label: string | null; items: T[] }[] {
  const groups = new Map<string | null, T[]>()
  for (const item of [...items].sort(compareDevItems)) {
    const key = item.phase_label?.trim() || null
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups.entries()].map(([label, list]) => ({ label, items: list }))
}
