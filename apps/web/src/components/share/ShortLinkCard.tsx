import { Copy, Download, Link2 } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { saveFile } from '../../lib/download'
import { svgToPng } from '../../lib/share-image'
import { readableUrl } from '../../lib/short-link'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'
import { QrCode } from '../workshop/QrCode'

/**
 * A short link (ADR 0026) as it is handed out: the address in large type, copy, and its QR
 * code, also as a PNG for posters. The link never changes, so printed codes keep working.
 */
export function ShortLinkCard({
  link,
  qrLabel,
  fileName,
}: {
  link: string
  qrLabel: string
  /** Name of the downloaded QR picture, without ".png". */
  fileName: string
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const qr = useRef<HTMLDivElement>(null)
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <div ref={qr} className="shrink-0 self-start rounded-xl border border-line bg-white p-3">
        <QrCode value={link} size={168} label={qrLabel} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="flex items-center gap-2 font-mono text-lg font-semibold break-all text-brand-800">
          <Link2 aria-hidden="true" className="size-5 shrink-0" />
          {readableUrl(link)}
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
              if (png) saveFile(png, `${fileName}.png`)
            }}
          >
            {t('share.downloadQr')}
          </Button>
        </div>
        <p className="text-xs text-ink-muted">{t('share.linkNote')}</p>
      </div>
    </div>
  )
}
