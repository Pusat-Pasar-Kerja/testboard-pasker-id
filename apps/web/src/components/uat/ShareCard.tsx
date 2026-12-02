import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Download, ImageUp, Link2, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { saveFile, siteBase } from '../../lib/download'
import { formatDate, toLocale } from '../../lib/format'
import { drawShareImage, svgToPng } from '../../lib/share-image'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { Section } from '../ui/Section'
import { useToast } from '../ui/toast-context'
import { QrCode } from '../workshop/QrCode'

/**
 * "Bagikan" (ADR 0024): the UAT's short link, its QR code for posters and tables, and the
 * preview picture chat apps show. The picture is drawn here and saved on the server.
 */
export function ShareCard({
  code,
  uat,
}: {
  code: string
  uat: {
    id: string
    name: string
    is_public: boolean
    phase: string | null
    starts_at: string | null
    ends_at: string | null
  }
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const canvas = useRef<HTMLCanvasElement>(null)
  const qr = useRef<HTMLDivElement>(null)
  const [drawn, setDrawn] = useState<Blob | null>(null)
  const key = ['uat-share', code, uat.id]
  const share = useQuery({ queryKey: key, queryFn: () => ds.getUatShare(code, uat.id) })
  const create = useMutation({
    mutationFn: () => ds.createUatShare(code, uat.id),
    onSuccess: (data) => queryClient.setQueryData(key, data),
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  const save = useMutation({
    mutationFn: (image: Blob) => ds.uploadUatShareImage(code, uat.id, image),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data)
      toast.show(t('share.imageSaved'))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  const period = [uat.starts_at, uat.ends_at]
    .filter((d): d is string => Boolean(d))
    .map((d) => formatDate(d, locale))
    .filter((d, i, all) => all.indexOf(d) === i)
    .join(' – ')

  // Draw the preview whenever the card is shown or the UAT changes.
  useEffect(() => {
    if (!canvas.current) return
    let stop = false
    void drawShareImage(canvas.current, {
      title: uat.name,
      subtitle: [uat.phase, period].filter(Boolean).join(' · '),
      footer: t('public.footer'),
      badge: t('share.badge'),
    }).then((blob) => {
      if (!stop) setDrawn(blob)
    })
    return () => {
      stop = true
    }
  }, [uat.name, uat.phase, period, t])

  const link = share.data?.path ? `${siteBase()}${share.data.path}` : null

  return (
    <Section title={t('share.title')} description={t('share.intro')}>
      <div className="space-y-5">
        {!uat.is_public && (
          <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning">
            {t('share.notPublic')}
          </p>
        )}
        {link ? (
          <div className="flex flex-col gap-4 md:flex-row md:items-start">
            <div ref={qr} className="shrink-0 rounded-xl border border-line bg-white p-3">
              <QrCode value={link} size={168} label={t('share.qrLabel', { name: uat.name })} />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <p className="flex items-center gap-2 font-mono text-lg font-semibold break-all text-brand-800">
                <Link2 aria-hidden="true" className="size-5 shrink-0" />
                {link}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={Copy}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link)
                      toast.show(t('share.copied'))
                    } catch {
                      toast.show(link)
                    }
                  }}
                >
                  {t('share.copy')}
                </Button>
                <Button
                  variant="secondary"
                  icon={Download}
                  onClick={async () => {
                    const svg = qr.current?.querySelector('svg')
                    const png = svg ? await svgToPng(svg) : null
                    if (png) saveFile(png, `qr-${share.data?.code ?? 'uat'}.png`)
                  }}
                >
                  {t('share.downloadQr')}
                </Button>
              </div>
              <p className="text-xs text-ink-muted">{t('share.linkNote')}</p>
            </div>
          </div>
        ) : (
          <Button icon={Share2} loading={create.isPending} onClick={() => create.mutate()}>
            {t('share.create')}
          </Button>
        )}

        <div className="space-y-2">
          <p className="text-sm font-semibold">{t('share.preview')}</p>
          <canvas
            ref={canvas}
            role="img"
            aria-label={t('share.previewLabel', { name: uat.name })}
            className="w-full max-w-xl rounded-xl border border-line"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              icon={ImageUp}
              loading={save.isPending}
              disabled={!drawn}
              onClick={() => drawn && save.mutate(drawn)}
            >
              {t('share.saveImage')}
            </Button>
            <span className="text-xs text-ink-muted">
              {share.data?.image
                ? t('share.imageAt', { date: formatDate(share.data.image.updated_at, locale) })
                : t('share.imageNone')}
            </span>
          </div>
        </div>
      </div>
    </Section>
  )
}
