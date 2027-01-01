import {
  BULK_MAX,
  type BulkDeleteResult,
  type BulkEffect,
  type BulkOutcome,
  type BulkResult,
  type Paginated,
} from '@testboard/shared'

/**
 * A selection larger than BULK_MAX goes to the API in steps of BULK_MAX (ADR 0032); the
 * answers are added up so the person sees one result.
 */
export async function inSteps<R>(
  ids: readonly string[],
  run: (part: string[]) => Promise<R>,
  merge: (total: R, next: R) => R,
  onProgress?: (done: number) => void,
): Promise<R> {
  let total: R | undefined
  for (let start = 0; start < ids.length; start += BULK_MAX) {
    const part = ids.slice(start, start + BULK_MAX)
    const next = await run(part)
    total = total === undefined ? next : merge(total, next)
    onProgress?.(Math.min(ids.length, start + part.length))
  }
  if (total === undefined) throw new Error('inSteps needs at least one id')
  return total
}

const add = <K extends string>(
  a: Partial<Record<K, number>>,
  b: Partial<Record<K, number>>,
): Partial<Record<K, number>> => {
  const sum: Partial<Record<K, number>> = { ...a }
  for (const [key, value] of Object.entries(b) as [K, number][]) {
    sum[key] = (sum[key] ?? 0) + value
  }
  return sum
}

export const mergeDeletes = (a: BulkDeleteResult, b: BulkDeleteResult): BulkDeleteResult => ({
  outcomes: add<BulkOutcome>(a.outcomes, b.outcomes),
  effects: add<BulkEffect>(a.effects, b.effects),
  skipped: [...a.skipped, ...b.skipped],
})

export const mergeUpdates = (a: BulkResult, b: BulkResult): BulkResult => ({
  updated: a.updated + b.updated,
  unchanged: a.unchanged + b.unchanged,
  skipped: [...a.skipped, ...b.skipped],
})

/** How many items a delete result touches (deleted, archived or switched off). */
export const affected = (result: BulkDeleteResult) =>
  (result.outcomes.DELETED ?? 0) + (result.outcomes.ARCHIVED ?? 0) + (result.outcomes.RETIRED ?? 0)

/** The most rows "Pilih Semua Hasil Saringan" gathers from a server-paged list. */
export const MATCHING_MAX = 2000

/**
 * Every row a server-paged list's filter matches, page by page (at most MATCHING_MAX), for
 * "Pilih Semua Hasil Saringan". The list's own query keeps its filter; only the page changes.
 */
export async function allPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<Paginated<T>>,
): Promise<T[]> {
  const pageSize = 100
  const first = await fetchPage(1, pageSize)
  const rows = [...first.data]
  const pages = Math.ceil(Math.min(first.total, MATCHING_MAX) / pageSize)
  for (let page = 2; page <= pages; page += 1) {
    rows.push(...(await fetchPage(page, pageSize)).data)
  }
  return rows.slice(0, MATCHING_MAX)
}
