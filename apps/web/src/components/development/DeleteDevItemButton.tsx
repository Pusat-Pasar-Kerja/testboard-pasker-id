import type { DevItemDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { projectPath } from '../../hooks/route-state'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus" on a development module (ADR 0029): only the row of the workbook goes. The features
 * it headed, their scenarios and every test result stay where they are.
 */
export function DeleteDevItemButton({ code, item }: { code: string; item: DevItemDto }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  const remove = useMutation({
    mutationFn: () => ds.deleteDevItem(code, item.id),
    onSuccess: async () => {
      setOpen(false)
      toast.show(t('development.delete.deleted', { code: item.code }))
      navigate(projectPath(code, 'pengembangan'), { replace: true })
      await invalidateDevelopment(queryClient, code)
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  return (
    <>
      <Button variant="secondary" icon={Trash2} onClick={() => setOpen(true)}>
        {t('development.delete.button')}
      </Button>
      <ConfirmDialog
        open={open}
        tone="danger"
        title={t('development.delete.title', { code: item.code })}
        confirmLabel={t('development.delete.confirm')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-3 space-y-3 text-sm text-ink-muted">
          <p>{t('development.delete.body', { code: item.code, title: item.title })}</p>
          <p>{t('removal.irreversible')}</p>
        </div>
      </ConfirmDialog>
    </>
  )
}
