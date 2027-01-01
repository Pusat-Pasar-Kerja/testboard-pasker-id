import { BULK_EFFECTS, type BulkDeleteResult, type BulkEffect } from '@testboard/shared'
import { LoaderCircle } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { affected, inSteps, mergeDeletes } from '../../lib/bulk-steps'
import { SkippedList } from '../ui/BulkBar'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'
import { bulkVerbOf, hasNote, isRemovedNoun, type BulkNoun } from './bulk-verb'

/**
 * Where a list names an effect in its own words; 'none' leaves the line out. A deleted project
 * takes every scenario with it, tested ones included; a UAT's scenarios stay where they are and
 * only their results move, to Tanpa UAT.
 */
const EFFECT_WORDS: Partial<
  Record<
    BulkNoun,
    Partial<Record<BulkEffect, 'deleted_all_scenarios' | 'results_without_uat' | 'none'>>
  >
> = {
  projects: { deleted_scenarios: 'deleted_all_scenarios' },
  uats: { moved_scenarios: 'none', moved_results: 'results_without_uat' },
}

/**
 * Hapus Sekaligus (ADR 0032). The dialog first asks the server what would happen (a dry run
 * through the same deletes), names the consequences, and only then lets the person delete.
 * It speaks with the list's own verb (Keluarkan, Buang) and adds what its single dialog says
 * about what else goes and what stays. Projects and accounts also need the number of selected
 * items typed, and the server checks that number again. Mount it only while it is open, so
 * every opening starts with a fresh check.
 */
export function BulkDeleteDialog({
  noun,
  ids,
  run,
  needsCount = false,
  ready = true,
  choiceKey = '',
  titleValues,
  children,
  onClose,
  onDone,
}: {
  /** Which list: its noun names the items in the title. */
  noun: BulkNoun
  ids: string[]
  /**
   * One step of at most BULK_MAX ids; dryRun only checks. confirmCount is the number typed
   * (the size of the selection while checking), for the lists that need it.
   */
  run: (ids: string[], dryRun: boolean, confirmCount: number) => Promise<BulkDeleteResult>
  needsCount?: boolean
  /** The choice in the dialog is complete (a target Fase, for example). */
  ready?: boolean
  /** The check runs again whenever this changes. */
  choiceKey?: string
  /** Names in the title, such as the Fase the folders leave. */
  titleValues?: Record<string, string>
  /** Choices that change what happens, shown above the consequences. */
  children?: ReactNode
  onClose: () => void
  onDone: (result: BulkDeleteResult) => void
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const inputId = useId()
  const [round, setRound] = useState(0)
  const [check, setCheck] = useState<{
    key: string
    result?: BulkDeleteResult
    error?: string
  } | null>(null)
  const [typed, setTyped] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const key = `${ids.join(',')}|${choiceKey}|${round}`

  useEffect(() => {
    if (!ready || ids.length === 0) return
    let live = true
    inSteps(ids, (part) => run(part, true, ids.length), mergeDeletes)
      .then((result) => {
        if (live) setCheck({ key, result })
      })
      .catch((error: unknown) => {
        if (live) setCheck({ key, error: apiErrorText(t, error) })
      })
    return () => {
      live = false
    }
    // `run` is a new function on every render of the caller; the key says what changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key])

  const current = check?.key === key ? check : null
  const result = current?.result ?? null
  const checkError = current?.error ?? null
  const count = result ? affected(result) : 0
  const typedCount = Number(typed.trim())
  const typedOk = !needsCount || typedCount === ids.length
  const busy = progress !== null
  const verb = bulkVerbOf(noun)
  // Keluarkan has nothing that cannot be undone: the items can be added back at any time.
  const final = verb === 'discard' ? 'discard' : 'delete'

  const confirm = async () => {
    setProgress(0)
    try {
      // The list shows what happened, with the reason for every item that was skipped.
      const confirmCount = needsCount ? typedCount : ids.length
      onDone(
        await inSteps(ids, (part) => run(part, false, confirmCount), mergeDeletes, setProgress),
      )
    } catch (error) {
      toast.show(apiErrorText(t, error), 'error')
      // Something changed meanwhile: check again before anything else is deleted.
      setRound((value) => value + 1)
    } finally {
      setProgress(null)
    }
  }

  const lines: string[] = []
  if (result) {
    const o = result.outcomes
    if (o.DELETED) lines.push(t(`bulk.verbs.${verb}.will`, { count: o.DELETED }))
    if (o.ARCHIVED) lines.push(t('bulk.deleteDialog.willArchive', { count: o.ARCHIVED }))
    if (o.RETIRED) lines.push(t('bulk.deleteDialog.willRetire', { count: o.RETIRED }))
    if (o.UNCHANGED) lines.push(t('bulk.deleteDialog.alreadyDone', { count: o.UNCHANGED }))
    for (const effect of BULK_EFFECTS) {
      const value = result.effects[effect]
      const key = EFFECT_WORDS[noun]?.[effect] ?? effect
      if (value && key !== 'none')
        lines.push(t(`bulk.deleteDialog.effects.${key}`, { count: value }))
    }
  }

  return (
    <ConfirmDialog
      open
      title={
        isRemovedNoun(noun)
          ? t(`bulk.verbs.remove.titles.${noun}`, { ...titleValues, count: ids.length })
          : t(`bulk.verbs.${final}.title`, {
              count: ids.length,
              noun: t(`bulk.nouns.${noun}`, { count: ids.length }),
            })
      }
      // "Hapus 0" reads oddly: with nothing to delete the button just says Hapus (disabled).
      confirmLabel={
        count > 0 ? t(`bulk.verbs.${verb}.confirm`, { count }) : t(`bulk.verbs.${verb}.button`)
      }
      busy={busy}
      confirmDisabled={!result || count === 0 || !typedOk}
      onConfirm={() => void confirm()}
      onCancel={onClose}
    >
      {children && <div className="mt-4 space-y-3">{children}</div>}
      <div className="mt-4 text-sm" aria-live="polite">
        {busy ? (
          <p className="flex items-center gap-2 text-ink-muted">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            {t(`bulk.verbs.${verb}.progress`, { done: progress, total: ids.length })}
          </p>
        ) : checkError ? (
          <p className="text-danger">{checkError}</p>
        ) : !ready ? null : !result ? (
          <p className="flex items-center gap-2 text-ink-muted">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            {t('bulk.deleteDialog.checking')}
          </p>
        ) : (
          <>
            {count === 0 ? (
              <p>{t(`bulk.verbs.${verb}.nothing`)}</p>
            ) : (
              <>
                <ul className="list-disc space-y-1 pl-5">
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {hasNote(noun) && <p className="mt-3">{t(`bulk.deleteDialog.notes.${noun}`)}</p>}
              </>
            )}
            {result.skipped.length > 0 && (
              <div className="mt-3">
                <p className="font-semibold">
                  {t('bulk.deleteDialog.willSkip', { count: result.skipped.length })}
                </p>
                <SkippedList skipped={result.skipped} />
              </div>
            )}
            {verb !== 'remove' && (result.outcomes.DELETED ?? 0) > 0 && (
              <p className="mt-3 text-ink-muted">{t(`bulk.verbs.${final}.irreversible`)}</p>
            )}
          </>
        )}
      </div>
      {needsCount && result && count > 0 && (
        <div className="mt-4">
          <label htmlFor={inputId} className="text-sm font-semibold">
            {t('bulk.deleteDialog.typeCountHint', { count: ids.length })}
          </label>
          <input
            id={inputId}
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={busy}
            className="mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-base tabular-nums"
          />
        </div>
      )}
    </ConfirmDialog>
  )
}
