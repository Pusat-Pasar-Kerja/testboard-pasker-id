import { Maximize2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toLocale } from '../../lib/format'
import { GUIDE_SHOTS, type GuideShot } from './shots.gen'

/** A guide picture in the reader's language: public/panduan/<id|en>/<name>.webp. */
function shotUrl(name: GuideShot, locale: 'id' | 'en'): string {
  return `${import.meta.env.BASE_URL}panduan/${locale}/${name}.webp`
}

/**
 * One picture of the guide, taken from demo mode (example data only) by
 * scripts/guide-screenshots.mjs. The caption says what it shows; pressing the picture opens
 * it full size in a new tab. Width and height keep its space while it loads.
 */
export function Shot({ name, className = '' }: { name: GuideShot; className?: string }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const size = GUIDE_SHOTS[name][locale]
  const caption = t(`guide.shots.${name}`)
  const src = shotUrl(name, locale)
  return (
    <figure className={className}>
      <a
        href={src}
        target="_blank"
        rel="noopener"
        className="group relative block overflow-hidden rounded-2xl border border-line bg-canvas shadow-xs transition-shadow hover:shadow-md"
      >
        <img
          src={src}
          width={size.width}
          height={size.height}
          alt={caption}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
        <span className="sr-only">{t('guide.shot.newTab')}</span>
        <span
          aria-hidden="true"
          className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-brand-900/85 px-3 py-1.5 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Maximize2 className="size-3.5" />
          {t('guide.shot.zoom')}
        </span>
      </a>
      {/* The picture's alt text already says this, so screen readers hear it once. */}
      <figcaption aria-hidden="true" className="mt-2 text-sm text-ink-muted">
        {caption}
      </figcaption>
    </figure>
  )
}

/** Phone pictures: one at phone width, or two side by side. */
export function PhoneShots({ names }: { names: GuideShot[] }) {
  return (
    <div className={`grid gap-4 ${names.length > 1 ? 'max-w-xl grid-cols-2' : 'max-w-72'}`}>
      {names.map((name) => (
        <Shot key={name} name={name} />
      ))}
    </div>
  )
}
