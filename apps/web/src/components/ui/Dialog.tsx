import { useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '../../hooks/use-focus-trap'
import { Button } from './Button'
import { DialogBody, DialogFoot, DialogFrame, DialogHead } from './DialogFrame'

/** Accessible modal confirmation (destructive actions always confirm, doc 03). */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  tone = 'danger',
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel: string
  tone?: 'danger' | 'primary'
  busy?: boolean
  /** The choice in the dialog is not complete yet (nothing happens on confirm). */
  confirmDisabled?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const bodyId = useId()
  // Focus "cancel" first so Enter never triggers a destructive action by accident.
  useFocusTrap(open, ref, onCancel, '[data-autofocus]')
  if (!open) return null
  return (
    <DialogFrame
      panelRef={ref}
      role="alertdialog"
      titleId={titleId}
      descriptionId={body ? bodyId : undefined}
      width="narrow"
      onBackdrop={busy ? undefined : onCancel}
    >
      <DialogHead className="pb-1">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
      </DialogHead>
      {(body || children) && (
        <DialogBody>
          {body && (
            <div id={bodyId} className="text-sm text-ink-muted">
              {body}
            </div>
          )}
          {children}
        </DialogBody>
      )}
      <DialogFoot>
        <Button variant="secondary" onClick={onCancel} disabled={busy} data-autofocus>
          {t('actions.cancel')}
        </Button>
        <Button variant={tone} onClick={onConfirm} loading={busy} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      </DialogFoot>
    </DialogFrame>
  )
}
