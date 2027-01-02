import {
  TRANSFER_ACTIONS,
  type TransferAction,
  type TransferMessage,
  type TransferOutcome,
  type TransferPreview,
} from '@testboard/shared'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, CircleCheckBig, FileSpreadsheet, Images, UploadCloud } from 'lucide-react'
import { useId, useState, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { projectPath } from '../../hooks/route-state'
import { ApiClientError } from '../../services/api-client'
import { apiErrorText } from '../../lib/api-errors'
import { DOT, formatBytes, formatNumber, toLocale } from '../../lib/format'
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

/** The numbers of a preview in one even row (on a phone three, then two). Zero stays grey. */
function Counts({ counts }: { counts: TransferPreview['counts'] }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  return (
    <ul className="grid grid-cols-6 gap-2 sm:grid-cols-5" aria-label={t('transfer.summary')}>
      {TRANSFER_ACTIONS.map((action, index) => (
        <li
          key={action}
          className={`flex flex-col items-center justify-center rounded-xl px-1 py-2 text-center sm:col-span-1 ${
            index < 3 ? 'col-span-2' : 'col-span-3'
          } ${counts[action] > 0 ? ACTION_STYLE[action] : ACTION_STYLE.UNCHANGED}`}
        >
          <span className="text-xl leading-tight font-bold tabular-nums">
            {formatNumber(counts[action], locale)}
          </span>{' '}
          <span className="text-xs font-semibold">{t(`transfer.counts.${action}`)}</span>
        </li>
      ))}
    </ul>
  )
}

/** How far the upload or the import is: the words, the number, and a bar below them. */
function Progress({
  label,
  detail,
  done,
  total,
}: {
  label: string
  detail: string
  done: number
  total: number
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-ink-muted tabular-nums">{detail}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={detail}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-chart-track"
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-soft"
          style={{ width: `${total > 0 ? Math.round((done / total) * 100) : 0}%` }}
        />
      </div>
    </div>
  )
}

/** Choose the file, or drop it here; the chosen file shows with its size. */
function FileArea({
  file,
  disabled,
  onFile,
}: {
  file: File | null
  disabled: boolean
  onFile: (file: File) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const inputId = useId()
  const [dragging, setDragging] = useState(false)
  const Icon = file ? FileSpreadsheet : UploadCloud
  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium">
        {t('transfer.chooseFile')}
      </label>
      <div
        onDragOver={(event: DragEvent) => {
          event.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event: DragEvent) => {
          event.preventDefault()
          setDragging(false)
          const dropped = event.dataTransfer.files[0]
          if (dropped && !disabled) onFile(dropped)
        }}
        className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors duration-200 ease-soft ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-line-strong bg-canvas'
        }`}
      >
        <Icon aria-hidden="true" className="size-8 text-brand-600" />
        {file ? (
          <p className="max-w-full text-sm">
            <span className="font-semibold wrap-anywhere">{file.name}</span>
            <span className="block text-xs text-ink-muted">{formatBytes(file.size, locale)}</span>
          </p>
        ) : (
          <p className="text-sm text-ink-muted">{t('transfer.drop')}</p>
        )}
        <input
          id={inputId}
          type="file"
          accept=".xlsx,.csv,.zip"
          disabled={disabled}
          className="peer sr-only"
          onChange={(event) => {
            const chosen = event.target.files?.[0]
            if (chosen) onFile(chosen)
          }}
        />
        <label
          htmlFor={inputId}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500 peer-disabled:pointer-events-none peer-disabled:opacity-50 hover:bg-neutral-soft"
        >
          {t(file ? 'transfer.change' : 'transfer.choose')}
        </label>
      </div>
    </div>
  )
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
    const stored = outcome.files.linked + outcome.files.uploaded
    return (
      <FormDialog
        open
        wide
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
        {stored > 0 && (
          <div className="flex items-start gap-2 rounded-xl bg-brand-50 p-4 text-sm text-ink">
            <Images aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">{t('transfer.filesStored', { count: stored })}</p>
              <p>{t(`transfer.filesWhere.${outcome.kind}`, t('transfer.filesWhere.other'))}</p>
              {code && (
                <Link
                  to={projectPath(code, 'evidence')}
                  onClick={close}
                  className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                >
                  {t('transfer.filesOpen')}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              )}
            </div>
          </div>
        )}
        {outcome.files.missing > 0 && (
          <p className="rounded-xl bg-warning-soft p-4 text-sm text-warning">
            {t('transfer.filesMissing', { count: outcome.files.missing })}
          </p>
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
        wide
        title={title}
        description={t(run.isPending ? 'transfer.applyingNote' : 'transfer.previewNote')}
        pinned={
          <>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="min-w-0 truncate font-semibold" title={shown.filename}>
                {shown.filename}
              </span>
              <button
                type="button"
                // Kept still while "Terapkan" runs, like Batal: the progress stays on screen.
                disabled={run.isPending}
                onClick={() => {
                  setShown(null)
                  setFile(null)
                }}
                className="shrink-0 font-semibold text-brand-700 underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('transfer.another')}
              </button>
            </div>
            <Counts counts={shown.counts} />
            {run.isPending && applied && (
              <div className="space-y-3 rounded-xl bg-brand-50 p-4 text-sm text-ink">
                <Progress
                  label={t('transfer.applying')}
                  detail={t('transfer.applyingProgress', applied)}
                  {...applied}
                />
                <p role="status">{t('transfer.applyingLong')}</p>
              </div>
            )}
          </>
        }
        submitLabel={t(run.isPending ? 'transfer.applying' : 'transfer.apply')}
        busy={run.isPending || check.isPending}
        onSubmit={() => {
          setProblem(null)
          if (changes === 0) return setProblem(t('transfer.nothing'))
          run.mutate(shown.token)
        }}
        onCancel={close}
      >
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
        {shown.counts.UNCHANGED > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showUnchanged}
              onChange={(e) => setShowUnchanged(e.target.checked)}
              className="size-4 accent-brand-700"
            />
            {t('transfer.showUnchanged')}
          </label>
        )}
        {shown.rows.length < Object.values(shown.counts).reduce((sum, n) => sum + n, 0) && (
          <p className="text-xs text-ink-muted">
            {t('transfer.firstRows', { count: shown.rows.length })}
          </p>
        )}
        {/* As long as it needs to be: the dialog scrolls, the list has no scrollbar of its own. */}
        <ol className="divide-y divide-line rounded-xl border border-line">
          {rows.map((row) => (
            <li key={`${row.sheet}-${row.row}`} className="px-3 py-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="text-xs text-ink-muted">
                    {t('transfer.row', { row: row.row })}
                    {DOT}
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
        <FormAlert message={problem} />
      </FormDialog>
    )
  }

  return (
    <FormDialog
      open
      wide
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
      <FileArea
        file={file}
        disabled={check.isPending}
        onFile={(chosen) => {
          setFile(chosen)
          setProblem(null)
        }}
      />
      {options}
      {check.isPending && progress > 0 && progress < 1 && (
        <Progress
          label={t('transfer.uploading')}
          detail={`${Math.round(progress * 100)}%`}
          done={Math.round(progress * 100)}
          total={100}
        />
      )}
      <FormAlert message={problem} />
    </FormDialog>
  )
}
