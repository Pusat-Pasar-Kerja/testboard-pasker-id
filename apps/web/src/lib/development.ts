import {
  compareDevRows,
  isNamedSheet,
  latestDevRow,
  type DevFeatureDto,
  type DevRowDto,
  type DevStatus,
  type ImportSourceFormat,
} from '@testboard/shared'
import { projectPath } from '../hooks/route-state'
import { UNASSIGNED_PHASE } from './uat'

/**
 * Pengembangan (ADR 0029, ADR 0030) in the browser: the lines of the table, the status dot of
 * the left menu, the filters and where a Fitur opens. The badges live with the other badges.
 */

/** The dot beside a Fitur in the left menu; the status is also read out as text. */
export const DEV_STATUS_DOT: Record<DevStatus, string> = {
  TODO: 'bg-line-strong',
  ON_PROGRESS: 'bg-brand-600',
  DONE_DEV: 'bg-info',
  QA: 'bg-info',
  UAT: 'bg-info',
  WAITING_RELEASE: 'bg-info',
  ON_HOLD: 'bg-warning',
  BUG_FIXING: 'bg-danger',
  PRODUCTION: 'bg-success',
}

/** "Fase 1" in the address (?fase=Fase%201); the Fitur without one use this word. */
export const NO_DEV_PHASE = 'tanpa-fase'

export const devPhaseKey = (label: string | null) => label?.trim() || NO_DEV_PHASE

/**
 * One line of the Pengembangan table: a workbook row with its Fitur, as in Excel, or a Fitur
 * that has no row yet (so every Fitur of the project is listed).
 */
export interface DevLine {
  key: string
  feature: DevFeatureDto
  row: DevRowDto | null
}

/** The rows in the workbook's order (Phase, then ID), then the Fitur without a row by name. */
export function devLines(features: readonly DevFeatureDto[]): DevLine[] {
  const rows = features
    .flatMap((feature) => feature.rows.map((row) => ({ key: `row-${row.id}`, feature, row })))
    .sort((a, b) => compareDevRows(a.row, b.row))
  const bare = features
    .filter((feature) => feature.rows.length === 0)
    .sort((a, b) =>
      a.module.name.localeCompare(b.module.name, 'id', { numeric: true, sensitivity: 'base' }),
    )
    .map((feature) => ({ key: `feature-${feature.module.id}`, feature, row: null }))
  return [...rows, ...bare]
}

/** The lines a menu folder or a chip stands for. */
export function inDevPhase(line: DevLine, key: string) {
  return devPhaseKey(line.row?.phase_label ?? null) === key
}

/** The average of the typed progress of each Fitur's newest row, over those that have one. */
export function averageProgress(features: readonly DevFeatureDto[]) {
  const values = features
    .map((f) => latestDevRow(f)?.progress_pct ?? null)
    .filter((v): v is number => v !== null)
  if (values.length === 0) return null
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
}

/**
 * Where a Fitur opens. The people who manage the project open the same Fitur page as from its
 * Fase (the newest Fase it is in, else "Belum Masuk Fase"); a Pengguna opens its progress.
 */
export function devFeaturePath(code: string, feature: DevFeatureDto, manager: boolean) {
  const inPhase = [...feature.phases].reverse().find((p) => p.id !== null)
  const loose = feature.phases.find((p) => p.id === null)
  if (manager && (inPhase || loose)) {
    return projectPath(code, `fase/${inPhase?.id ?? UNASSIGNED_PHASE}/fitur/${feature.module.id}`)
  }
  return projectPath(code, `pengembangan/fitur/${feature.module.id}`)
}

/** Today in Jakarta as YYYY-MM-DD: the default "Update Terakhir". */
export const todayInJakarta = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())

/**
 * Whether a Fitur can be deleted from the project (ADR 0030). Only one that nothing uses can go,
 * so no test result loses its Fitur: "free" (in no Fase, no scenario), "phase" (still in a Fase,
 * or with scenarios in "Belum Masuk Fase"), "archive" (only archived tested scenarios hold it).
 * The server checks the same again.
 */
export function devFeatureRemoval(feature: DevFeatureDto): 'free' | 'phase' | 'archive' {
  if (feature.phases.length === 0) return 'archive'
  if (feature.tests.scenarios > 0 || feature.phases.some((p) => p.id !== null)) return 'phase'
  return 'free'
}

/**
 * The held Fitur of an import preview (ADR 0030). One that a named Excel sheet stands for starts
 * with the sheet's name, so an old tracker's "Lowongan Kerja" sheet is recorded under that name;
 * the others start with their code.
 */
export function heldFromSheets(
  codes: readonly string[],
  sheets: readonly { name: string; include: boolean; module_code: string }[],
  format: ImportSourceFormat,
): { module_code: string; name: string }[] {
  return codes.map((code) => {
    const sheet = sheets.find(
      (s) =>
        s.include && s.module_code.trim().toUpperCase() === code && isNamedSheet(s.name, format),
    )
    return { module_code: code, name: sheet?.name.trim() ?? code }
  })
}

/**
 * A code for a new Fitur from its name, until someone types their own: the first letters of
 * each word (Kalender Bursa Kerja -> KBK), or the first letters of a single word, made
 * unique with -2, -3, …
 */
export function suggestFeatureCode(name: string, taken: ReadonlySet<string>): string {
  const words = name
    .normalize('NFKD')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return ''
  let base =
    words.length === 1
      ? words[0]!.slice(0, 8)
      : words
          .map((w) => w[0])
          .join('')
          .slice(0, 8)
  if (base.length < 2) base = (words[0] ?? '').slice(0, 8).padEnd(2, 'X')
  if (!taken.has(base)) return base
  for (let n = 2; ; n += 1) {
    if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
  }
}
