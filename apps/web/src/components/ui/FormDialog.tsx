import type { BulkCreateList, BulkCreateResult } from '@testboard/shared'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '../../hooks/use-focus-trap'
import { bulkAddText } from '../../lib/bulk-report'
import { BulkAddPanel } from '../bulk/BulkAddPanel'
import { Button } from './Button'
import { DIALOG_COLUMN, DialogBody, DialogFoot, DialogFrame, DialogHead } from './DialogFrame'
import { ManyTabs } from './ManyTabs'
import { useToast } from './toast-context'

/** The "Banyak Sekaligus" tab of an Add dialog (ADR 0032). */
export interface ManyRows {
  list: BulkCreateList
  run: (rows: Record<string, string>[], dryRun: boolean) => Promise<BulkCreateResult>
  onDone: (result: BulkCreateResult) => void
}

/** Modal with a small form (create/edit), in the same frame as ConfirmDialog; Esc cancels. */
export function FormDialog({
  open,
  title,
  description,
  pinned,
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
  /** Stays in view above the part that scrolls: the sum of a long list, how far it is. */
  pinned?: ReactNode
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
  // A field that was refused can sit outside the part on screen, while the buttons always
  // show: after pressing one, the first such field comes into view.
  const submitted = useRef(false)
  useEffect(() => {
    if (!submitted.current) return
    const field = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!field) return
    submitted.current = false
    field.focus({ preventScroll: true })
    field.scrollIntoView?.({ block: 'center' })
  })
  if (!open) return null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    // A dialog opened from inside another form (React events bubble through portals) must not
    // submit that form too.
    event.stopPropagation()
    if (busy) return
    submitted.current = true
    onSubmit()
  }
  const body = showMany ? (
    <BulkAddPanel
      inDialog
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
    <form
      onSubmit={submit}
      // Typing again answers the refusal; the page then leaves the cursor alone.
      onInput={() => {
        submitted.current = false
      }}
      noValidate
      className={DIALOG_COLUMN}
    >
      <DialogBody className="space-y-4">{children}</DialogBody>
      <DialogFoot>
        {!hideCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {t('actions.cancel')}
          </Button>
        )}
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </DialogFoot>
    </form>
  )
  return (
    <DialogFrame
      panelRef={ref}
      titleId={titleId}
      width={wide || showMany ? 'wide' : 'normal'}
      onBackdrop={blocked ? undefined : onCancel}
    >
      <DialogHead>
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        {pinned && <div className="mt-4 space-y-3">{pinned}</div>}
      </DialogHead>
      {many ? (
        <ManyTabs
          mode={mode}
          onChange={setMode}
          disabled={blocked}
          label={title}
          className="mx-6 mt-1 mb-3 shrink-0"
          panelClassName={DIALOG_COLUMN}
        >
          {body}
        </ManyTabs>
      ) : (
        body
      )}
    </DialogFrame>
  )
}
