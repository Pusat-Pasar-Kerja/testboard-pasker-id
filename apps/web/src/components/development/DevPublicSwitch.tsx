import type { DevFeatureDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { useToast } from '../ui/toast-context'

/**
 * "Tampilkan di Publik" for one Fitur (ADR 0030): off at first. The public home page then shows
 * its name, Fase, stage and target from the newest row; nothing else leaves the workspace. A
 * Fitur without a row has nothing to show, so the switch waits for its first row.
 */
export function DevPublicSwitch({
  code,
  feature,
  compact = false,
}: {
  code: string
  feature: DevFeatureDto
  /** In a table cell: the switch with a label for screen readers only. */
  compact?: boolean
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const id = useId()
  const hintId = `${id}-hint`
  const empty = feature.rows.length === 0
  const name = feature.module.name

  const save = useMutation({
    mutationFn: (on: boolean) =>
      ds.setDevPublic(code, { module_ids: [feature.module.id], dev_public: on }),
    onSuccess: async (_result, on) => {
      await invalidateDevelopment(queryClient, code)
      toast.show(t(on ? 'development.public.savedOn' : 'development.public.savedOff', { name }))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  const checked = save.isPending ? Boolean(save.variables) : feature.dev_public
  const label = compact ? t('development.public.labelFor', { name }) : t('development.public.label')
  return (
    <div className={compact ? 'inline-flex' : 'flex flex-col gap-1'}>
      <label
        htmlFor={id}
        className={`inline-flex min-h-11 items-center gap-3 ${
          empty ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        }`}
      >
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={empty || save.isPending}
          aria-describedby={empty ? hintId : undefined}
          onChange={(event) => save.mutate(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative inline-flex h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-brand-700 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-300 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5 motion-reduce:transition-none motion-reduce:after:transition-none"
        />
        <span className={compact ? 'sr-only' : 'text-sm font-medium'}>{label}</span>
      </label>
      {empty && (
        <p id={hintId} className={compact ? 'sr-only' : 'text-xs text-ink-muted'}>
          {t('development.public.needsRow')}
        </p>
      )}
    </div>
  )
}
