import type { BulkDeleteResult, BulkResult, BulkSkipped } from '@testboard/shared'
import { Trash2, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { joinReport } from '../../lib/bulk-report'
import type { BulkVerb } from '../bulk/bulk-verb'
import { useBulkReason } from './bulk-reason'
import { Button } from './Button'

export const BULK_SELECT =
  'min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus:border-brand-600'

/**
 * Bar shown while rows are selected (ADR 0013, ADR 0032): how many, the actions, Hapus
 * Sekaligus, and "clear selection". On a phone it stays at the bottom of the screen, within
 * reach of the thumb; from the small breakpoint up it sticks just below the site header.
 */
export function BulkBar({
  count,
  onClear,
  onDelete,
  deleteLabel,
  deleteIcon = Trash2,
  matching,
  children,
}: {
  count: number
  onClear: () => void
  /** Hapus Sekaligus; left out where the role may not delete. */
  onDelete?: () => void
  /** The list's own verb: Keluarkan Sekaligus or Buang Sekaligus (ADR 0032). */
  deleteLabel?: string
  deleteIcon?: LucideIcon
  /** Everything the current filter shows, when that is more than what is selected. */
  matching?: { total: number; onSelect: () => void; busy?: boolean }
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const open = count > 0
  // The page gets room at the bottom on a phone so the bar never hides the last rows.
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.classList.add('bulk-bar-open')
    return () => root.classList.remove('bulk-bar-open')
  }, [open])
  if (!open) return null
  const more = matching && matching.total > count
  return (
    <div
      role="region"
      aria-label={t('bulk.selected', { count })}
      className="fixed inset-x-2 bottom-2 z-30 flex max-h-[60vh] animate-fade-in flex-wrap items-center gap-2 overflow-y-auto rounded-xl border border-brand-200 bg-brand-50 p-3 shadow-lg sm:sticky sm:inset-x-auto sm:top-20 sm:bottom-auto sm:z-20 sm:mb-4 sm:max-h-none sm:overflow-visible sm:shadow-sm"
    >
      <div className="mr-auto flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-live="polite" className="text-sm font-semibold text-brand-800">
          {t('bulk.selected', { count })}
        </span>
        {more && (
          <button
            type="button"
            onClick={matching.onSelect}
            disabled={matching.busy}
            className="min-h-11 rounded-lg px-1 text-sm font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-800 disabled:opacity-60"
          >
            {matching.busy
              ? t('bulk.selectingMatching')
              : t('bulk.selectMatching', { count: matching.total })}
          </button>
        )}
        {matching && !more && matching.total > 1 && (
          <span className="text-sm text-brand-800">
            {t('bulk.allMatching', { count: matching.total })}
          </span>
        )}
      </div>
      {children}
      {/* On a phone the buttons share their row evenly and Batal Pilih takes its own. */}
      {onDelete && (
        <Button variant="danger" icon={deleteIcon} onClick={onDelete} className="grow sm:grow-0">
          {deleteLabel ?? t('bulk.verbs.delete.bar')}
        </Button>
      )}
      <Button variant="ghost" icon={X} onClick={onClear} className="w-full sm:w-auto">
        {t('bulk.clear')}
      </Button>
    </div>
  )
}

/** The skipped items, each with its code and why. */
export function SkippedList({ skipped }: { skipped: BulkSkipped[] }) {
  const { t } = useTranslation()
  const reason = useBulkReason()
  if (skipped.length === 0) return null
  return (
    <ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs text-ink-muted">
      {skipped.map((item) => (
        <li key={item.id}>
          {/* Never a database id: an item without a code is named in words. */}
          {item.code ? <span className="font-mono">{item.code}</span> : t('bulk.noCode')}:{' '}
          {reason(item.reason)}
        </li>
      ))}
    </ul>
  )
}

function ReportShell({
  text,
  skipped,
  onClose,
}: {
  text: string
  skipped: BulkSkipped[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  // The bar that was in view is gone; bring the outcome into view instead.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])
  return (
    <div
      ref={ref}
      role="status"
      className="mb-4 animate-fade-in scroll-mt-20 rounded-xl border border-line bg-surface p-3 text-sm"
    >
      <div className="flex items-start gap-2">
        <p className="mr-auto">{text}</p>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex size-8 items-center justify-center rounded-lg text-ink-muted hover:bg-neutral-soft"
        >
          <X aria-hidden="true" className="size-4" />
          <span className="sr-only">{t('actions.close')}</span>
        </button>
      </div>
      <SkippedList skipped={skipped} />
    </div>
  )
}

/** What happened: changed / already so / skipped (with the reason per item). */
export function BulkReport({ result, onClose }: { result: BulkResult; onClose: () => void }) {
  const { t } = useTranslation()
  const skipped = result.skipped.length
  return (
    <ReportShell
      text={joinReport([
        t('bulk.reportParts.updated', { count: result.updated }),
        result.unchanged > 0 && t('bulk.reportParts.unchanged', { count: result.unchanged }),
        skipped > 0 && t('bulk.reportParts.skipped', { count: skipped }),
      ])}
      skipped={result.skipped}
      onClose={onClose}
    />
  )
}

/** What a bulk delete did: deleted (or taken out, or thrown away) / archived / skipped. */
export function BulkDeleteReport({
  result,
  verb = 'delete',
  onClose,
}: {
  result: BulkDeleteResult
  verb?: BulkVerb
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { DELETED = 0, ARCHIVED = 0, RETIRED = 0, UNCHANGED = 0 } = result.outcomes
  const skipped = result.skipped.length
  return (
    <ReportShell
      text={joinReport([
        t(`bulk.verbs.${verb}.done`, { count: DELETED }),
        ARCHIVED > 0 && t('bulk.reportParts.archived', { count: ARCHIVED }),
        RETIRED > 0 && t('bulk.reportParts.retired', { count: RETIRED }),
        UNCHANGED > 0 && t('bulk.reportParts.alreadyArchived', { count: UNCHANGED }),
        skipped > 0 && t('bulk.reportParts.skipped', { count: skipped }),
      ])}
      skipped={result.skipped}
      onClose={onClose}
    />
  )
}
