import {
  TRANSFER_ACTIONS,
  type TransferAction,
  type TransferMessage,
  type TransferOutcome,
  type TransferPreview,
} from '@testboard/shared'
import { useMutation } from '@tanstack/react-query'
import { CircleCheckBig, FileUp, Upload } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiClientError } from '../../services/api-client'
import { apiErrorText } from '../../lib/api-errors'
import type { UploadOptions } from '../../services/data-source'
import { HeldFeatures, RecordHeldDialog } from '../development/HeldFeatures'
import { FormAlert } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'

const ACTION_STYLE: Record<TransferAction, string> = {
  CREATE: 'bg-success-soft text-success',
  UPDATE: 'bg-info-soft text-info',
  UNCHANGED: 'bg-neutral-soft text-ink-muted',
  SKIP: 'bg-neutral-soft text-ink-muted',
  ERROR: 'bg-danger-soft text-danger',
}

const MESSAGE_STYLE: Record<TransferMessage['level'], string> = {
  error: 'text-danger',
  warning: 'text-warning',
  info: 'text-ink-muted',
}

/** The words for a reason code from the server (file or row). */
function useReason() {
  const { t } = useTranslation()
  const tx = t as unknown as (key: string, options?: Record<string, unknown>) => string
  return {
    file: (code: string) =>
      tx(`transfer.errors.${code}`, { defaultValue: tx('transfer.errors.CORRUPT') }),
    row: (message: TransferMessage) =>
      tx(`transfer.messages.${message.code}`, {
        value: message.value ?? '',
        defaultValue: message.value ? `${message.code}: ${message.value}` : message.code,
      }),
  }
}

/**
 * "Impor" (ADR 0022): choose a file, see exactly what would change, then "Terapkan". Nothing
 * is written before that, and "Terapkan" checks the same upload again against the data as
 * it is at that moment.
 */
export function ImportDialog({
  code,
  open,
  title,
  intro,
  options,
  canCheck = true,
  preview,
  apply,
  onDone,
  onClose,
}: {
  /** The project, for the Fitur an import holds (ADR 0030); none for account imports. */
  code?: string
  open: boolean
  title: string
  intro: string
  /** Choices for this kind of import (Fase, where results go, ...). */
  options?: ReactNode
  /** False while a required choice is missing. */
  canCheck?: boolean
  preview: (file: File, upload: UploadOptions) => Promise<TransferPreview>
  /** `onProgress` is called while a big file goes on in the background (v1.12.1). */
  apply: (
    token: string,
    onProgress?: (done: number, total: number) => void,
  ) => Promise<TransferOutcome>
  onDone: (outcome: TransferOutcome) => void | Promise<void>
  onClose: () => void
}) {
  const { t } = useTranslation()
  const reason = useReason()
  const [file, setFile] = useState<File | null>(null)
  const [progress, setProgress] = useState(0)
  const [shown, setShown] = useState<TransferPreview | null>(null)
  const [outcome, setOutcome] = useState<TransferOutcome | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [showUnchanged, setShowUnchanged] = useState(false)
  const [recording, setRecording] = useState(false)
  /** Rows done of a "Terapkan" that went on in the background (a big file, v1.12.1). */
  const [applied, setApplied] = useState<{ done: number; total: number } | null>(null)

  const errorText = (error: unknown) => {
    if (error instanceof ApiClientError) {
      const detail = error.details[0]?.message
      if (detail && (error.details[0]?.field === 'file' || error.details[0]?.field === 'token')) {
        return reason.file(detail)
      }
    }
    return apiErrorText(t, error)
  }

  const check = useMutation({
    mutationFn: (chosen: File) => preview(chosen, { onProgress: setProgress }),
    onSuccess: (result) => {
      setShown(result)
      setProblem(null)
    },
    onError: (error) => setProblem(errorText(error)),
  })
  const run = useMutation({
    mutationFn: (token: string) => apply(token, (done, total) => setApplied({ done, total })),
    onSuccess: async (result) => {
      setOutcome(result)
      await onDone(result)
    },
    onError: (error) => setProblem(errorText(error)),
  })

  const reset = () => {
    setRecording(false)
    setFile(null)
    setShown(null)
    setOutcome(null)
    setProblem(null)
    setProgress(0)
    setApplied(null)
  }
  const close = () => {
    reset()
    onClose()
  }

  if (!open) return null

  if (outcome) {
    return (
      <FormDialog
        open
        title={t('transfer.done')}
        submitLabel={t('actions.close')}
        hideCancel
        onSubmit={close}
        onCancel={close}
      >
        <p className="flex items-start gap-2 rounded-xl bg-success-soft p-4 text-success">
          <CircleCheckBig aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {t('transfer.doneBody', {
            create: outcome.counts.CREATE,
            update: outcome.counts.UPDATE,
            error: outcome.counts.ERROR,
          })}
        </p>
        {outcome.files.linked + outcome.files.uploaded + outcome.files.missing > 0 && (
          <p className="text-sm text-ink-muted">{t('transfer.files', { ...outcome.files })}</p>
        )}
      </FormDialog>
    )
  }

  // Shown in place of the preview, never on top of it (one dialog at a time).
  if (shown && recording && code) {
    return (
      <RecordHeldDialog
        code={code}
        held={shown.held_features}
        onClose={() => setRecording(false)}
        onRecorded={() => {
          setRecording(false)
          if (file) check.mutate(file)
        }}
      />
    )
  }

  if (shown) {
    const changes = shown.counts.CREATE + shown.counts.UPDATE
    const rows = shown.rows.filter((row) => showUnchanged || row.action !== 'UNCHANGED')
    return (
      <FormDialog
        open
        title={title}
        description={t('transfer.previewNote')}
        submitLabel={
          run.isPending
            ? applied && applied.total > 0
              ? t('transfer.applyingProgress', applied)
              : t('transfer.applying')
            : t('transfer.apply')
        }
        busy={run.isPending || check.isPending}
        onSubmit={() => {
          setProblem(null)
          if (changes === 0) return setProblem(t('transfer.nothing'))
          run.mutate(shown.token)
        }}
        onCancel={close}
      >
        {run.isPending && applied && (
          <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-ink">
            {t('transfer.applyingLong')}
          </p>
        )}
        <p className="text-sm">
          <span className="font-semibold">{shown.filename}</span>{' '}
          <button
            type="button"
            // Kept still while "Terapkan" runs, like Batal: the progress stays on screen.
            disabled={run.isPending}
            onClick={() => {
              setShown(null)
              setFile(null)
            }}
            className="ml-1 font-semibold text-brand-700 underline disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('transfer.another')}
          </button>
        </p>
        <ul className="flex flex-wrap gap-2" aria-label={t('transfer.summary')}>
          {TRANSFER_ACTIONS.map((action) => (
            <li
              key={action}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${ACTION_STYLE[action]}`}
            >
              {t(`transfer.counts.${action}`)}: {shown.counts[action]}
            </li>
          ))}
        </ul>
        {shown.files.linked + shown.files.uploaded + shown.files.missing > 0 && (
          <p className="text-sm text-ink-muted">{t('transfer.files', { ...shown.files })}</p>
        )}
        {code && shown.held_features.length > 0 && (
          <HeldFeatures
            code={code}
            held={shown.held_features}
            heldRows={shown.held_features.reduce((sum, f) => sum + f.rows, 0)}
            onRecord={() => setRecording(true)}
          />
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showUnchanged}
            onChange={(e) => setShowUnchanged(e.target.checked)}
            className="size-4 accent-brand-700"
          />
          {t('transfer.showUnchanged')}
        </label>
        <ol className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {rows.map((row) => (
            <li key={`${row.sheet}-${row.row}`} className="px-3 py-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="text-xs text-ink-muted">
                    {t('transfer.row', { row: row.row })} ·{' '}
                  </span>
                  <span className="break-words">{row.label}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_STYLE[row.action]}`}
                >
                  {t(`transfer.counts.${row.action}`)}
                </span>
              </div>
              {row.messages.length > 0 && (
                <ul className="mt-1 space-y-0.5">
                  {row.messages.map((message, index) => (
                    <li key={index} className={`text-xs ${MESSAGE_STYLE[message.level]}`}>
                      {reason.row(message)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {rows.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-ink-muted">
              {t('transfer.nothing')}
            </li>
          )}
        </ol>
        {shown.rows.length < Object.values(shown.counts).reduce((sum, n) => sum + n, 0) && (
          <p className="text-xs text-ink-muted">
            {t('transfer.firstRows', { count: shown.rows.length })}
          </p>
        )}
        <FormAlert message={problem} />
      </FormDialog>
    )
  }

  return (
    <FormDialog
      open
      title={title}
      description={intro}
      submitLabel={check.isPending ? t('transfer.checking') : t('transfer.check')}
      busy={check.isPending}
      onSubmit={() => {
        setProblem(null)
        if (!file) return setProblem(t('transfer.chooseFirst'))
        if (!canCheck) return setProblem(t('form.invalid'))
        check.mutate(file)
      }}
      onCancel={close}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{t('transfer.chooseFile')}</span>
        <span className="flex items-center gap-3 rounded-xl border-2 border-dashed border-line-strong p-4">
          <FileUp aria-hidden="true" className="size-6 shrink-0 text-brand-700" />
          <input
            type="file"
            accept=".xlsx,.csv,.zip"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setProblem(null)
            }}
            className="min-w-0 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-800"
          />
        </span>
      </label>
      {options}
      {check.isPending && progress > 0 && progress < 1 && (
        <p className="flex items-center gap-2 text-sm text-ink-muted" role="status">
          <Upload aria-hidden="true" className="size-4" />
          {t('transfer.uploading', { percent: Math.round(progress * 100) })}
        </p>
      )}
      <FormAlert message={problem} />
    </FormDialog>
  )
}
