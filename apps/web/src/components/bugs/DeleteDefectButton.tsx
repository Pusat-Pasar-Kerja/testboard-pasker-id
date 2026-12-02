import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { invalidateDefectData } from '../../hooks/queries'
import { projectPath } from '../../hooks/route-state'
import { invalidateStructure } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus" on a problem (ADR 0028), for the people who manage the project: the problem goes
 * with its comments and history; results it was linked to stay.
 */
export function DeleteDefectButton({
  code,
  defect,
}: {
  code: string
  defect: { id: string; bug_code: string }
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const remove = useMutation({
    mutationFn: () => ds.deleteDefect(code, defect.id),
    onSuccess: async () => {
      setOpen(false)
      toast.show(t('removal.defect.done', { code: defect.bug_code }))
      navigate(projectPath(code, 'bugs'), { replace: true })
      await invalidateDefectData(queryClient, code)
      await invalidateStructure(queryClient, code)
    },
    onError: (error) => {
      setOpen(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })
  return (
    <>
      <Button variant="ghost" icon={Trash2} onClick={() => setOpen(true)}>
        {t('removal.defect.delete')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('removal.defect.title', { code: defect.bug_code })}
        body={`${t('removal.defect.body')} ${t('removal.irreversible')}`}
        confirmLabel={t('removal.defect.confirm')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}
