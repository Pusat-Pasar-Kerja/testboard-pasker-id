import type { BulkCreateList, BulkCreateResult } from '@testboard/shared'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '../../hooks/use-focus-trap'
import { bulkAddText } from '../../lib/bulk-report'
import { useExitRef } from './exit'
import { BulkAddPanel } from '../bulk/BulkAddPanel'
import { Button } from './Button'
import { ManyTabs } from './ManyTabs'
import { useToast } from './toast-context'

/** The "Banyak Sekaligus" tab of an Add dialog (ADR 0032). */
export interface ManyRows {
  list: BulkCreateList
  run: (rows: Record<string, string>[], dryRun: boolean) => Promise<BulkCreateResult>
  onDone: (result: BulkCreateResult) => void
}

/** Modal with a small form (create/edit). Portalled like ConfirmDialog; Esc cancels. */
export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  busy = false,
  hideCancel = false,
  wide = false,
  onSubmit,
  onCancel,
  many,
  children,
}: {
  open: boolean
  title: string
  description?: ReactNode
  submitLabel: string
  busy?: boolean
  /** Only the submit button (e.g. a "Done" step that shows a result). */
  hideCancel?: boolean
  /** Room for two columns of fields (a form with many fields). */
  wide?: boolean
  onSubmit: () => void
  onCancel: () => void
  /** Adds a "Banyak Sekaligus" tab: rows pasted or read from the template. */
  many?: ManyRows
  children: ReactNode
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [mode, setMode] = useState<'one' | 'many'>('one')
  const [manyBusy, setManyBusy] = useState(false)
  const blocked = busy || manyBusy
  const showMany = many !== undefined && mode === 'many'
  useFocusTrap(open, ref, blocked ? () => {} : onCancel, 'input, textarea, select')
  const exitRef = useExitRef<HTMLDivElement>()
  if (!open) return null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    // A dialog opened from inside another form (React events bubble through portals) must not
    // submit that form too.
    event.stopPropagation()
    if (!busy) onSubmit()
  }
  const body = showMany ? (
    <BulkAddPanel
      list={many.list}
      run={many.run}
      onDone={(result) => {
        setMode('one')
        toast.show(bulkAddText(t, result))
        many.onDone(result)
      }}
      onCancel={onCancel}
      onBusy={setManyBusy}
    />
  ) : (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4">
      {children}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        {!hideCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {t('actions.cancel')}
          </Button>
        )}
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
  return createPortal(
    <div ref={exitRef} className="fixed inset-0 z-50 flex justify-center overflow-y-auto p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 animate-fade-in bg-brand-900/45 backdrop-blur-[2px]"
        onClick={blocked ? undefined : onCancel}
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative mt-auto w-full sm:mb-auto ${wide || showMany ? 'max-w-2xl' : 'max-w-lg'} animate-pop-in rounded-2xl bg-surface p-6 shadow-lg`}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        {many ? (
          <ManyTabs
            mode={mode}
            onChange={setMode}
            disabled={blocked}
            label={title}
            className="mt-4"
          >
            {body}
          </ManyTabs>
        ) : (
          body
        )}
      </div>
    </div>,
    document.body,
  )
}
