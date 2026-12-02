import { shortCodeOf, type ShortLinkProblem } from '@testboard/shared'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { EmptyState, LoadingState } from '../components/ui/States'
import { PublicSiteLayout } from '../layout/PublicSiteLayout'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'
import { NotFoundRoute } from './NotFoundRoute'

const problemOf = (error: unknown): ShortLinkProblem => {
  const reason = error instanceof ApiClientError ? error.details[0]?.message : undefined
  return reason === 'NOT_PUBLIC' || reason === 'CARD_INVALID' ? reason : 'NOT_FOUND'
}

const PROBLEM_KEYS = {
  NOT_FOUND: ['shortLink.notFoundTitle', 'shortLink.notFound'],
  NOT_PUBLIC: ['shortLink.notPublicTitle', 'shortLink.notPublic'],
  CARD_INVALID: ['shortLink.cardInvalidTitle', 'shortLink.cardInvalid'],
} as const

/**
 * A short link …/K7QM opened in the website (ADR 0026): any spelling, also lower case. On the
 * server Apache answers the upper-case form first, with a preview for chat apps.
 */
export function ShortLinkPage() {
  const { t } = useTranslation()
  const { code = '' } = useParams()
  const ds = useDataSource()
  const valid = shortCodeOf(code)
  const target = useQuery({
    queryKey: ['short-link', valid],
    queryFn: () => ds.resolveShortLink(valid ?? ''),
    retry: false,
    enabled: valid !== null,
  })
  // Any other single word is simply a page that does not exist.
  if (!valid) return <NotFoundRoute />
  if (target.isSuccess) return <Navigate to={`/${target.data.path}`} replace />
  const [title, text] = PROBLEM_KEYS[problemOf(target.error)]
  return (
    <PublicSiteLayout>
      {target.isPending ? (
        <LoadingState rows={3} />
      ) : (
        <EmptyState
          title={t(title)}
          description={t(text)}
          action={
            <Link
              to="/publik"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand-700 px-5 font-semibold text-white hover:bg-brand-800"
            >
              {t('shortLink.home')}
            </Link>
          }
        />
      )}
    </PublicSiteLayout>
  )
}
