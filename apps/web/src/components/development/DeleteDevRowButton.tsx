import type { DevRowDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus" on a progress row (ADR 0030): only the row of the workbook goes. Its Fitur, the
 * Fitur's scenarios and every test result stay where they are.
 */
export function DeleteDevRowButton({
  code,
  row,
  featureName,
  iconOnly = false,
}: {
  code: string
  row: DevRowDto
  featureName: string
  /** In a short list: the bin alone, named for screen readers. */
  iconOnly?: boolean
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const remove = useMutation({
    mutationFn: () => ds.deleteDevRow(code, row.id),
    onSuccess: async () => {
      setOpen(false)
      toast.show(t('development.delete.deleted', { code: row.code }))
      await invalidateDevelopment(queryClient, code)
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  return (
    <>
      <Button
        variant="secondary"
        icon={Trash2}
        onClick={() => setOpen(true)}
        className={iconOnly ? 'w-11 px-0' : ''}
        aria-label={iconOnly ? t('development.delete.labelFor', { code: row.code }) : undefined}
      >
        {iconOnly ? null : t('development.delete.button')}
      </Button>
      <ConfirmDialog
        open={open}
        tone="danger"
        title={t('development.delete.title', { code: row.code })}
        confirmLabel={t('development.delete.confirm')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-3 space-y-3 text-sm text-ink-muted">
          <p>{t('development.delete.body', { code: row.code, name: featureName })}</p>
          <p>{t('removal.irreversible')}</p>
        </div>
      </ConfirmDialog>
    </>
  )
}
