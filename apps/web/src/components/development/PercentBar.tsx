import { useTranslation } from 'react-i18next'
import { formatPercent, toLocale } from '../../lib/format'

/**
 * A percentage as a number with a thin bar under it (Pengembangan, ADR 0029). The number is
 * the information; the bar only helps the eye compare rows.
 */
export function PercentBar({
  value,
  size = 'sm',
}: {
  value: number | null
  /** `lg` on the module's own page. */
  size?: 'sm' | 'lg'
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const width = value === null ? 0 : Math.min(100, Math.max(0, value))
  const fill = width >= 100 ? 'bg-success' : 'bg-brand-600'
  return (
    // In a narrow list (a small laptop, or a zoomed page) the bars give way first.
    <span className={`block ${size === 'lg' ? 'w-full' : 'w-14 @5xl:w-20'}`}>
      <span
        className={`block font-semibold tabular-nums ${size === 'lg' ? 'text-2xl tracking-tight' : 'text-sm'}`}
      >
        {value === null ? t('fields.none') : formatPercent(value, locale, 2)}
      </span>
      <span
        aria-hidden="true"
        className={`mt-1 block overflow-hidden rounded-full bg-neutral-soft ${size === 'lg' ? 'h-2' : 'h-1.5'}`}
      >
        <span className={`block h-full rounded-full ${fill}`} style={{ width: `${width}%` }} />
      </span>
    </span>
  )
}
