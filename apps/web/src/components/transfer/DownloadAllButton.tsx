import { useMutation } from '@tanstack/react-query'
import { FileArchive } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { saveFile } from '../../lib/download'
import { useShortBase } from '../../lib/short-link'
import { toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'

/** "Unduh semua" (ADR 0022): the whole project, its UATs and all their files in one ZIP. */
export function DownloadAllButton({ code }: { code: string }) {
  const { t, i18n } = useTranslation()
  const ds = useDataSource()
  const shortBase = useShortBase()
  const toast = useToast()
  const download = useMutation({
    mutationFn: () =>
      ds.exportProjectData(code, 'all', {
        format: 'zip',
        locale: toLocale(i18n.resolvedLanguage),
        link_base: shortBase,
      }),
    onSuccess: ({ blob, filename }) => {
      saveFile(blob, filename)
      toast.show(t('transfer.downloaded', { name: filename }))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <Button
      variant="secondary"
      icon={FileArchive}
      loading={download.isPending}
      title={t('transfer.allHint')}
      onClick={() => download.mutate()}
    >
      {download.isPending ? t('transfer.downloading') : t('transfer.all')}
    </Button>
  )
}
