import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Navigate, useParams } from 'react-router'
import { EmptyState, LoadingState } from '../components/ui/States'
import { PublicSiteLayout } from '../layout/PublicSiteLayout'
import { useDataSource } from '../services/use-data-source'

/**
 * A short link /u/<code> opened inside the website (ADR 0024). On the server Apache answers
 * it first with the UAT's own link preview; this page covers the cases it does not.
 */
export function ShareRedirectPage() {
  const { t } = useTranslation()
  const { code = '' } = useParams()
  const ds = useDataSource()
  const target = useQuery({
    queryKey: ['share-target', code],
    queryFn: () => ds.resolveShareLink(code),
    retry: false,
  })
  if (target.isSuccess) return <Navigate to={`/publik/uat/${target.data.uat_id}`} replace />
  return (
    <PublicSiteLayout>
      {target.isPending ? (
        <LoadingState rows={3} />
      ) : (
        <EmptyState title={t('share.notFoundTitle')} description={t('share.notFound')} />
      )}
    </PublicSiteLayout>
  )
}
