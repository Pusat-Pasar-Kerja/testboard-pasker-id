import { useQuery } from '@tanstack/react-query'
import { Download, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { ErrorState, LoadingState } from '../components/ui/States'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { formatDateTime, toLocale } from '../lib/format'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'
import { NotFoundPage } from './NotFoundPage'

/**
 * Where a file link from a download opens (ADR 0022): the photo itself, or a download button
 * for other files. Only people of the project see it; others are asked to sign in first.
 */
export function FileViewPage() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const { fileId = '' } = useParams()
  const ds = useDataSource()
  const file = useQuery({
    queryKey: ['file', code, fileId],
    queryFn: () => ds.getFileStatus(code, fileId),
    retry: false,
  })

  if (file.isPending) return <LoadingState rows={4} />
  if (file.isError) {
    return file.error instanceof ApiClientError && file.error.status === 404 ? (
      <NotFoundPage reason="item" />
    ) : (
      <ErrorState error={file.error} onRetry={() => void file.refetch()} />
    )
  }
  const f = file.data
  const ready = f.processing_status === 'READY' && f.scan_status === 'CLEAN'
  const isImage = f.stored_mime.startsWith('image/')

  return (
    <>
      <PageHeader
        title={f.original_filename}
        crumbs={[{ label: code, to: projectPath(code) }, { label: t('fileView.title') }]}
        subtitle={
          f.uploaded_by
            ? t('fileView.uploaded', {
                date: formatDateTime(f.uploaded_at, locale),
                name: f.uploaded_by.display_name,
              })
            : t('fileView.uploadedNone', { date: formatDateTime(f.uploaded_at, locale) })
        }
        actions={
          ready && (
            <a
              href={ds.fileUrl(code, f.id, 'download')}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white shadow-xs hover:bg-brand-800"
            >
              <Download aria-hidden="true" className="size-4" />
              {t('fileView.download')}
            </a>
          )
        }
      />
      <Section>
        {!ready ? (
          <p className="text-sm text-ink-muted">{t('fileView.notReady')}</p>
        ) : isImage ? (
          <img
            src={ds.fileUrl(code, f.id, 'preview')}
            alt={f.original_filename}
            className="mx-auto max-h-[75vh] w-auto rounded-lg border border-line"
          />
        ) : (
          <p className="flex items-center gap-3 text-sm">
            <FileText aria-hidden="true" className="size-6 text-brand-700" />
            {f.original_filename}
          </p>
        )}
      </Section>
    </>
  )
}
