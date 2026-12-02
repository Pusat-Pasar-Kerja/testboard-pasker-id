import type { UatDetailDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { projectPath } from '../../hooks/route-state'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus UAT" (owner's choice, 2 Dec 2026): the UAT goes with its people, groups, cards,
 * Berita Acara and links; its results stay as "Tanpa UAT" on their scenarios, and problems
 * stay. Admins and Super Admins only (the page shows it to managers).
 */
export function DeleteUatButton({ code, uat }: { code: string; uat: UatDetailDto }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const remove = useMutation({
    mutationFn: () => ds.deleteUat(code, uat.id),
    onSuccess: async (done) => {
      setOpen(false)
      toast.show(
        done.moved_results > 0
          ? t('uat.delete.done', { count: done.moved_results, name: uat.name })
          : t('uat.delete.doneEmpty', { name: uat.name }),
      )
      navigate(projectPath(code, 'uat'), { replace: true })
      await queryClient.invalidateQueries()
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <>
      <Button variant="secondary" icon={Trash2} onClick={() => setOpen(true)}>
        {t('uat.delete.button')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('uat.delete.title', { name: uat.name })}
        body={t('uat.delete.body')}
        confirmLabel={t('uat.delete.confirm')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      />
    </>
  )
}
