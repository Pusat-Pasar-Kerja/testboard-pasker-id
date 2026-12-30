import { devPercent, type DevItemDto, type DevStatus } from '@testboard/shared'

/**
 * Pengembangan (ADR 0029) in the browser: the status dot of the left menu and the filters of
 * the list. The badges themselves live with the other status badges.
 */

/** The dot beside a module in the left menu; the status is also read out as text. */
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

/** "Fase 1" in the address (?fase=Fase%201); the rows without one use this word. */
export const NO_DEV_PHASE = 'tanpa-fase'

export const devPhaseKey = (label: string | null) => label ?? NO_DEV_PHASE

/** The rows a menu folder or a chip stands for. */
export function inDevPhase(item: Pick<DevItemDto, 'phase_label'>, key: string) {
  return devPhaseKey(item.phase_label?.trim() || null) === key
}

/** The average of the typed progress, over the rows that have one. */
export function averageProgress(items: readonly Pick<DevItemDto, 'progress_pct'>[]) {
  const values = items.map((i) => i.progress_pct).filter((v): v is number => v !== null)
  if (values.length === 0) return null
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
}

/** QA % and UAT % as shown in the list and exported to Excel. */
export const shownPercent = (item: DevItemDto, which: 'qa' | 'uat') => devPercent(item, which)

/** Today in Jakarta as YYYY-MM-DD: the default "Update Terakhir". */
export const todayInJakarta = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
