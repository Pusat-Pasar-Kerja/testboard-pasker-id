import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookmarkPlus, PauseCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { useCan } from '../../hooks/permissions'
import { apiErrorText } from '../../lib/api-errors'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { FormAlert, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { useToast } from '../ui/toast-context'

export interface HeldFeatureItem {
  module_code: string
  /** The name the file gives; the code when it gives none. */
  name: string
  /** Rows of the file waiting for it, when known. */
  rows?: number
}

/**
 * "Ditahan Dulu" in an import preview (ADR 0030): rows that name a Fitur not recorded in
 * Pengembangan wait, so a typo never becomes a new Fitur. Whoever may record Fitur opens
 * RecordHeldDialog from here (the parent shows it in place of its own dialog, never on top);
 * then the same file is checked again.
 */
export function HeldFeatures({
  code,
  held,
  heldRows,
  onRecord,
}: {
  code: string
  held: readonly HeldFeatureItem[]
  /** All waiting rows of the file, when known. */
  heldRows?: number
  onRecord: () => void
}) {
  const { t } = useTranslation()
  const can = useCan(code)
  if (held.length === 0) return null
  return (
    <div role="status" className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <PauseCircle aria-hidden="true" className="size-5 shrink-0 text-warning" />
        {t('development.hold.title')}
      </p>
      <p className="mt-1 text-ink-muted">
        {heldRows === undefined
          ? t('development.hold.bodyFeatures', { count: held.length })
          : t('development.hold.body', { count: heldRows })}
      </p>
      <ul className="mt-2 flex flex-wrap gap-2" aria-label={t('development.hold.listLabel')}>
        {held.map((f) => (
          <li
            key={f.module_code}
            className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium"
          >
            {f.name === f.module_code ? f.module_code : `${f.module_code} · ${f.name}`}
          </li>
        ))}
      </ul>
      {can('module.manage') ? (
        <Button className="mt-3" icon={BookmarkPlus} onClick={onRecord}>
          {t('development.hold.record')}
        </Button>
      ) : (
        <p className="mt-2 text-ink-muted">{t('development.hold.askAdmin')}</p>
      )}
    </div>
  )
}

/** "Catat di Pengembangan": every held Fitur at once, with its name checked first. */
export function RecordHeldDialog({
  code,
  held,
  onClose,
  onRecorded,
}: {
  code: string
  held: readonly HeldFeatureItem[]
  onClose: () => void
  onRecorded: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [names, setNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(held.map((f) => [f.module_code, f.name])),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: () =>
      ds.recordDevFeatures(code, {
        features: held.map((f) => ({
          module_code: f.module_code,
          name: (names[f.module_code] ?? '').trim(),
        })),
      }),
    onSuccess: async (created) => {
      await invalidateDevelopment(queryClient, code)
      toast.show(t('development.hold.recorded', { count: created.length }))
      onRecorded()
    },
    onError: (error) => {
      setFormError(null)
      if (error instanceof ApiClientError && error.status === 409) {
        const next: Record<string, string> = {}
        for (const detail of error.details) {
          const match = /^features\.(\d+)\.(module_code|name)$/.exec(detail.field ?? '')
          const f = match ? held[Number(match[1])] : undefined
          if (!f || !match) continue
          next[f.module_code] =
            match[2] === 'name' ? t('development.featureForm.nameTaken') : t('form.alreadyUsed')
        }
        setErrors(next)
        if (Object.keys(next).length > 0) return
      }
      setFormError(apiErrorText(t, error))
    },
  })

  const submit = () => {
    const next: Record<string, string> = {}
    for (const f of held) {
      if (!(names[f.module_code] ?? '').trim()) next[f.module_code] = t('form.required')
    }
    setErrors(next)
    if (Object.keys(next).length === 0) save.mutate()
  }

  return (
    <FormDialog
      open
      title={t('development.hold.recordTitle')}
      description={t('development.hold.recordIntro')}
      submitLabel={t('development.hold.recordSubmit', { count: held.length })}
      busy={save.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      <ul className="max-h-[50vh] space-y-4 overflow-y-auto">
        {held.map((f) => (
          <li key={f.module_code}>
            <TextField
              label={t('development.hold.nameFor', { code: f.module_code })}
              required
              value={names[f.module_code] ?? ''}
              maxLength={200}
              hint={f.rows ? t('development.hold.rowsWaiting', { count: f.rows }) : undefined}
              onChange={(e) => {
                setNames((x) => ({ ...x, [f.module_code]: e.target.value }))
                setErrors((x) => ({ ...x, [f.module_code]: '' }))
              }}
              error={errors[f.module_code] || undefined}
            />
          </li>
        ))}
      </ul>
      <FormAlert message={formError} />
    </FormDialog>
  )
}
