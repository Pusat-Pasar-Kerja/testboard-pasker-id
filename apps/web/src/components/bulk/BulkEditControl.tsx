import type { BulkResult } from '@testboard/shared'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { inSteps, mergeUpdates } from '../../lib/bulk-steps'
import { BULK_SELECT } from '../ui/BulkBar'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'

/** The question asked before a change whose single action asks first too. */
export interface BulkEditConfirm {
  title: string
  body?: string
  action: string
  tone?: 'danger' | 'primary'
}

export interface BulkEditField {
  key: string
  label: string
  options: { value: string; label: string }[]
  /**
   * Asks first where the single action does (switching accounts or table cards off, a website
   * role, archiving a project); null for the values that need no question.
   */
  confirm?: (value: string, count: number) => BulkEditConfirm | null
}

/**
 * Ubah Sekaligus in the bulk bar (ADR 0032): one field, one new value, applied to every
 * selected item through its own edit. Same shape as the Bug Reporting bar.
 */
export function BulkEditControl({
  ids,
  fields,
  run,
  onDone,
}: {
  ids: string[]
  fields: BulkEditField[]
  /** One step of at most BULK_MAX ids. */
  run: (ids: string[], field: string, value: string) => Promise<BulkResult>
  onDone: (result: BulkResult) => void
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const [field, setField] = useState(fields[0]?.key ?? '')
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<BulkEditConfirm | null>(null)
  const current = fields.find((f) => f.key === field) ?? fields[0]
  if (!current) return null

  const apply = async () => {
    setBusy(true)
    try {
      const result = await inSteps(ids, (part) => run(part, current.key, value), mergeUpdates)
      setValue('')
      onDone(result)
    } catch (error) {
      toast.show(apiErrorText(t, error), 'error')
    } finally {
      setBusy(false)
      setAsking(null)
    }
  }

  const start = () => {
    const question = current.confirm?.(value, ids.length) ?? null
    if (question) setAsking(question)
    else void apply()
  }

  return (
    <>
      {fields.length > 1 ? (
        <select
          aria-label={t('bulk.property')}
          className={BULK_SELECT}
          value={current.key}
          onChange={(event) => {
            setField(event.target.value)
            setValue('')
          }}
        >
          {fields.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      ) : null}
      <select
        aria-label={fields.length > 1 ? t('bulk.newValue') : current.label}
        className={BULK_SELECT}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      >
        <option value="">{fields.length > 1 ? t('bulk.chooseValue') : `${current.label}…`}</option>
        {current.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Button
        icon={Check}
        disabled={!value}
        loading={busy && asking === null}
        onClick={start}
        className="grow sm:grow-0"
      >
        {t('bulk.apply', { count: ids.length })}
      </Button>
      <ConfirmDialog
        open={asking !== null}
        title={asking?.title ?? ''}
        body={asking?.body}
        confirmLabel={asking?.action ?? ''}
        tone={asking?.tone}
        busy={busy}
        onConfirm={() => void apply()}
        onCancel={() => setAsking(null)}
      />
    </>
  )
}
