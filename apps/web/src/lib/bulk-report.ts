import type { BulkCreateResult } from '@testboard/shared'
import type { TFunction } from 'i18next'
import { DOT } from './format'

/**
 * A bulk report reads as the parts that happened, the main count always first: "2 dihapus",
 * "1 diubah · 1 dilewati". A part with nothing in it is left out (ADR 0032).
 */
export function joinReport(parts: (string | false)[]): string {
  return parts.filter(Boolean).join(DOT)
}

/** What Tambah Banyak Sekaligus did: "3 ditambahkan", or "3 ditambahkan · 1 dilewati". */
export function bulkAddText(t: TFunction, result: BulkCreateResult): string {
  const skipped = result.rows.length - result.created
  return joinReport([
    t('bulkAdd.added', { count: result.created }),
    skipped > 0 && t('bulk.reportParts.skipped', { count: skipped }),
  ])
}
