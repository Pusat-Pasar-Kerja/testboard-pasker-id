import type { EvidenceThumb } from '@testboard/shared'
import { Paperclip } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDataSource } from '../../services/use-data-source'
import { Lightbox } from './Lightbox'

const PICTURE = 'h-9 w-15 shrink-0 rounded-md border border-line bg-neutral-soft object-cover'

const photosOf = (files: readonly EvidenceThumb[]) =>
  files.filter((file) => file.evidence_type === 'SCREENSHOT')

function usePicture(code: string) {
  const ds = useDataSource()
  return {
    small: (file: EvidenceThumb) =>
      ds.fileUrl(code, file.id, file.has_thumbnail ? 'thumbnail' : 'preview'),
    full: (file: EvidenceThumb, kind: 'preview' | 'download') => ds.fileUrl(code, file.id, kind),
  }
}

/** Documents and logs next to the photos: how many, without a picture. */
function OtherFiles({ count }: { count: number }) {
  const { t } = useTranslation()
  if (count === 0) return null
  return (
    <span className="inline-flex items-center gap-1">
      <Paperclip aria-hidden="true" className="size-3.5" />
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{t('evidence.fileCount', { count })}</span>
    </span>
  )
}

/**
 * The photos of one row in a table (ADR 0034): the newest one small, with how many there are. A
 * click opens them large without leaving the list.
 */
export function EvidenceCell({
  code,
  files,
  name,
}: {
  code: string
  files: EvidenceThumb[]
  /** The code of the row, so a screen reader hears whose photos these are. */
  name: string
}) {
  const { t } = useTranslation()
  const picture = usePicture(code)
  const [open, setOpen] = useState<number | null>(null)
  const photos = photosOf(files)
  const newest = photos[0]
  if (files.length === 0) {
    return (
      <span className="text-ink-muted">
        <span aria-hidden="true">–</span>
        <span className="sr-only">{t('evidence.noPhoto')}</span>
      </span>
    )
  }
  return (
    <span className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
      {newest && (
        <button
          type="button"
          onClick={() => setOpen(0)}
          aria-label={t('evidence.openPhotos', { count: photos.length, name })}
          title={t('evidence.openPhotos', { count: photos.length, name })}
          className="inline-flex items-center gap-2 rounded-md font-semibold text-brand-700 hover:opacity-80"
        >
          <img src={picture.small(newest)} alt="" loading="lazy" className={PICTURE} />
          <span aria-hidden="true">{photos.length}</span>
        </button>
      )}
      <OtherFiles count={files.length - photos.length} />
      {open !== null && (
        <Lightbox
          files={photos}
          index={open}
          urlOf={picture.full}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </span>
  )
}

/** The same on a phone card: the card itself is the link, so the picture has no click of its own. */
export function EvidenceMark({ code, files }: { code: string; files: EvidenceThumb[] }) {
  const { t } = useTranslation()
  const picture = usePicture(code)
  const photos = photosOf(files)
  const newest = photos[0]
  if (files.length === 0) return null
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-muted tabular-nums">
      {newest && (
        <>
          <img src={picture.small(newest)} alt="" loading="lazy" className={PICTURE} />
          {t('evidence.photoCount', { count: photos.length })}
        </>
      )}
      <OtherFiles count={files.length - photos.length} />
    </span>
  )
}
