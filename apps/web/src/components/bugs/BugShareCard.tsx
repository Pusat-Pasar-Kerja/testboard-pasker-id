import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Share2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { shortUrl, useShortBase } from '../../lib/short-link'
import { useDataSource } from '../../services/use-data-source'
import { ShortLinkCard } from '../share/ShortLinkCard'
import { Button } from '../ui/Button'
import { Section } from '../ui/Section'
import { LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'

/** "Bagikan" for the public problem list (ADR 0026): its short link and QR code. */
export function BugShareCard({ code, projectName }: { code: string; projectName: string }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const base = useShortBase()
  const key = ['bugs-share', code]
  const share = useQuery({ queryKey: key, queryFn: () => ds.getBugsShare(code) })
  const create = useMutation({
    mutationFn: () => ds.createBugsShare(code),
    onSuccess: (data) => queryClient.setQueryData(key, data),
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <Section title={t('bugShare.title')} description={t('bugShare.intro')}>
      {share.isPending ? (
        <LoadingState rows={2} />
      ) : (
        <div className="space-y-4">
          {!share.data?.is_public && (
            <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning">
              {t('bugShare.notPublic')}
            </p>
          )}
          {share.data?.code ? (
            <ShortLinkCard
              link={shortUrl(base, share.data.code)}
              qrLabel={t('bugShare.qrLabel', { name: projectName })}
              fileName={`qr-masalah-${share.data.code}`}
            />
          ) : (
            <Button icon={Share2} loading={create.isPending} onClick={() => create.mutate()}>
              {t('share.create')}
            </Button>
          )}
        </div>
      )}
    </Section>
  )
}
