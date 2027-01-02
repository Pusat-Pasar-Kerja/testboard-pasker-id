import {
  DEV_PUBLIC_COLUMNS,
  DEV_PUBLIC_DEFAULT,
  DEV_PUBLIC_INTERNAL,
  devPublicColumns,
  type DevPublicColumn,
} from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { FormAlert } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { Switch } from '../ui/Switch'
import { useToast } from '../ui/toast-context'

/** One column: its name, what it shows and its switch. Without `onChange` it always shows. */
function ColumnSwitch({
  name,
  hint,
  internal = false,
  checked,
  disabled = false,
  onChange,
}: {
  name: string
  hint: string
  internal?: boolean
  checked: boolean
  disabled?: boolean
  onChange?: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <li className="border-b border-line">
      <label
        className={`relative flex h-full min-h-15 items-center justify-between gap-4 py-2.5 ${
          onChange ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
        }`}
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium">
            <span id={`${id}-name`}>{name}</span>{' '}
            {internal && (
              <span className="ml-1 rounded bg-warning-soft px-1.5 py-0.5 text-xs font-semibold text-warning">
                {t('development.public.columns.internal')}
              </span>
            )}
          </span>
          <span id={`${id}-hint`} className="block text-xs text-ink-muted">
            {hint}
          </span>
        </span>
        <Switch
          checked={checked}
          disabled={disabled || !onChange}
          labelledBy={`${id}-name`}
          describedBy={`${id}-hint`}
          onChange={() => onChange?.()}
        />
      </label>
    </li>
  )
}

/**
 * "Atur Kolom" (ADR 0035): an on/off switch for every column of the progress table on the public
 * home page. The Fitur's name always shows; Product Owner and Prioritas are marked as internal.
 */
export function PublicColumnsDialog({
  code,
  columns,
  onClose,
}: {
  code: string
  /** What the public sees now. */
  columns: readonly DevPublicColumn[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState<DevPublicColumn[]>([...columns])
  const usual = devPublicColumns(chosen).join() === DEV_PUBLIC_DEFAULT.join()

  const save = useMutation({
    mutationFn: () => ds.setDevPublicColumns(code, { columns: chosen }),
    onSuccess: async () => {
      await invalidateDevelopment(queryClient, code)
      toast.show(t('development.public.columns.saved'))
      onClose()
    },
  })

  const toggle = (column: DevPublicColumn) =>
    setChosen((now) => (now.includes(column) ? now.filter((c) => c !== column) : [...now, column]))

  return (
    <FormDialog
      open
      wide
      title={t('development.public.columns.title')}
      description={t('development.public.columns.intro')}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={() => save.mutate()}
      onCancel={onClose}
    >
      <fieldset>
        <legend className="sr-only">{t('development.public.columns.title')}</legend>
        <ul className="grid grid-cols-1 gap-x-8 @lg:grid-cols-2">
          <ColumnSwitch
            name={t('public.development.col.feature')}
            hint={t('development.public.columns.always')}
            checked
          />
          {DEV_PUBLIC_COLUMNS.map((column) => (
            <ColumnSwitch
              key={column}
              name={t(`public.development.col.${column}`)}
              hint={t(`development.public.columns.hint.${column}`)}
              internal={DEV_PUBLIC_INTERNAL.includes(column)}
              checked={chosen.includes(column)}
              disabled={save.isPending}
              onChange={() => toggle(column)}
            />
          ))}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-56 text-xs text-ink-muted">
          {t('development.public.columns.never')}
        </p>
        <Button
          variant="ghost"
          icon={RotateCcw}
          disabled={usual || save.isPending}
          onClick={() => setChosen([...DEV_PUBLIC_DEFAULT])}
        >
          {t('development.public.columns.reset')}
        </Button>
      </div>
      <FormAlert message={save.isError ? apiErrorText(t, save.error) : null} />
    </FormDialog>
  )
}
