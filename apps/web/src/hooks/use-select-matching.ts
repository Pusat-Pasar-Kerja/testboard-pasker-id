import type { Paginated } from '@testboard/shared'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '../components/ui/toast-context'
import { apiErrorText } from '../lib/api-errors'
import { allPages, MATCHING_MAX } from '../lib/bulk-steps'

/**
 * "Pilih Semua Hasil Saringan" for a list the server shows page by page (ADR 0032): asks for
 * every page of the current filter and adds the rows to the selection. More than MATCHING_MAX
 * matches are not selected; the person narrows the filter first. Pass the result to BulkTools
 * (or BulkBar) as `matching`.
 */
export function useSelectMatching<T>(
  total: number | undefined,
  fetchPage: (page: number, pageSize: number) => Promise<Paginated<T>>,
  selectRows: (rows: T[]) => void,
) {
  const { t } = useTranslation()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!total) return undefined
  return {
    total,
    busy,
    onSelect: () => {
      if (total > MATCHING_MAX) {
        toast.show(t('bulk.tooMany', { max: MATCHING_MAX }), 'error')
        return
      }
      setBusy(true)
      allPages(fetchPage)
        .then(selectRows, (error: unknown) => toast.show(apiErrorText(t, error), 'error'))
        .finally(() => setBusy(false))
    },
  }
}
