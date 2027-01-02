import type { PublicReportItem } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCan } from '../../hooks/permissions'
import { usePublicReports } from '../../hooks/structure-queries'
import { useRowSelection } from '../../hooks/use-row-selection'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { SelectAllRow, SelectBox } from '../ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'
import { InboxCard } from '../workshop/admin/InboxTab'

/**
 * Reports sent through the public form (after go-live). Nothing shows publicly until an
 * Admin has looked: mark it reviewed, say it is the same as a known problem, or throw it
 * away when it is not a problem (spam, a test, the wrong place), one by one or many at once
 * (ADR 0032).
 */
export function PublicReportsTab({ code }: { code: string }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const can = useCan(code)
  // Throwing many away asks for the same permission as the single Buang.
  const canDiscard = can('run.write')
  const reports = usePublicReports(code)
  const [discarding, setDiscarding] = useState<PublicReportItem | null>(null)
  const picked = useRowSelection<PublicReportItem>(
    reports.data ?? [],
    (item) => item.id,
    { row: (item) => t('bulk.selectRow', { code: item.bug_code }), all: t('bulk.selectAll') },
    code,
  )
  /** A report thrown away leaves this tab and the problem list. */
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['public-reports', code] })
    await queryClient.invalidateQueries({ queryKey: ['defects', code] })
  }
  const discard = useMutation({
    mutationFn: (item: PublicReportItem) => ds.deletePublicReport(code, item.id),
    onSuccess: async (_r, item) => {
      setDiscarding(null)
      await refresh()
      toast.show(t('bugReporting.reports.discarded', { code: item.bug_code }))
    },
    onError: (error) => {
      setDiscarding(null)
      toast.show(apiErrorText(t, error), 'error')
    },
  })
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-ink-muted">{t('bugReporting.reports.intro')}</p>
      {reports.isPending && <LoadingState rows={3} />}
      {reports.isError && (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      )}
      {reports.isSuccess && reports.data.length === 0 && (
        <EmptyState description={t('bugReporting.reports.empty')} />
      )}
      {/* Stays mounted when the last report is gone, so the outcome can still be read. */}
      {canDiscard && (
        <BulkTools
          noun="public_reports"
          ids={picked.ids}
          onClear={picked.clear}
          onChanged={refresh}
          remove={{
            run: (ids, dryRun) => ds.bulkDelete(code, 'public_reports', { ids, dry_run: dryRun }),
          }}
        />
      )}
      {reports.isSuccess && reports.data.length > 0 && (
        <>
          {canDiscard && <SelectAllRow selection={picked.selection} />}
          <ul className="space-y-4">
            {reports.data.map((item) => {
              const card = (
                <InboxCard
                  key={item.id}
                  code={code}
                  item={item}
                  canReview
                  review={(input) => ds.reviewPublicReport(code, item.id, input)}
                  refreshKeys={[['public-reports', code], ['defects', code], ['public']]}
                  from={
                    <>
                      {item.reporter ?? t('bugReporting.reports.anonymous')}
                      {item.contact && (
                        <span className="ml-1">
                          ({t('bugReporting.reports.contact')}: {item.contact})
                        </span>
                      )}
                    </>
                  }
                  where={[
                    t('workshop.inbox.feature', {
                      name: item.module?.name ?? t('public.report.partUnknown'),
                    }),
                    item.page ? t('workshop.inbox.page', { page: item.page }) : '',
                  ]}
                  actions={
                    <Button variant="ghost" icon={Trash2} onClick={() => setDiscarding(item)}>
                      {t('bugReporting.reports.discard')}
                    </Button>
                  }
                />
              )
              if (!canDiscard) return card
              const checked = picked.selection.isSelected(item)
              // The card is a list item of its own, so it sits in a one-item list beside its
              // checkbox; the ring marks a selected card, as on the other card lists.
              return (
                <li key={item.id} className="flex items-start gap-2">
                  <SelectBox
                    checked={checked}
                    onChange={() => picked.selection.onToggle(item)}
                    label={t('bulk.selectRow', { code: item.bug_code })}
                  />
                  <ul
                    className={`min-w-0 flex-1 rounded-xl ${checked ? 'ring-2 ring-brand-500' : ''}`}
                  >
                    {card}
                  </ul>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={discarding !== null}
        title={
          discarding ? t('bugReporting.reports.discardTitle', { code: discarding.bug_code }) : ''
        }
        body={t('bugReporting.reports.discardBody')}
        confirmLabel={t('bugReporting.reports.discard')}
        busy={discard.isPending}
        onConfirm={() => discarding && discard.mutate(discarding)}
        onCancel={() => setDiscarding(null)}
      />
    </div>
  )
}
