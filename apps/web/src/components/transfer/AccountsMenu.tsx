import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileSpreadsheet, FileUp } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { saveFile } from '../../lib/download'
import { toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'
import { ImportDialog } from './ImportDialog'

/** The website's accounts as a sheet and back (Super Admin, ADR 0022). Never passwords. */
export function AccountsMenu() {
  const { t, i18n } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [importing, setImporting] = useState(false)
  const download = useMutation({
    mutationFn: () => ds.exportAccounts(toLocale(i18n.resolvedLanguage)),
    onSuccess: ({ blob, filename }) => {
      saveFile(blob, filename)
      toast.show(t('transfer.downloaded', { name: filename }))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        icon={FileSpreadsheet}
        loading={download.isPending}
        title={t('transfer.personalNote')}
        onClick={() => download.mutate()}
      >
        {t('transfer.items.accounts')}
      </Button>
      <Button variant="secondary" icon={FileUp} onClick={() => setImporting(true)}>
        {t('transfer.importTitle.accounts')}
      </Button>
      <ImportDialog
        open={importing}
        title={t('transfer.importTitle.accounts')}
        intro={t('transfer.importIntro.accounts')}
        preview={(file, upload) => ds.previewAccountImport(file, upload)}
        apply={(token) => ds.applyAccountImport(token)}
        onDone={() => queryClient.invalidateQueries({ queryKey: ['admin-users'] })}
        onClose={() => setImporting(false)}
      />
    </div>
  )
}
