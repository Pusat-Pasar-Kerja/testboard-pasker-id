import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { PASTEL_CHIP, type Pastel } from '../ui/pastel'

/**
 * The number tiles of a page, two beside each other on a phone. `className` says how many fit on
 * wider screens. With large text on a phone they go one below the other, so a long word
 * ("Pengembangan") keeps to its tile.
 */
export function StatTiles({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className="@container">
      <div className={`grid grid-cols-2 gap-3 @max-[18rem]:grid-cols-1 ${className}`}>
        {children}
      </div>
    </div>
  )
}

/**
 * Stat tile: label (sentence case) + value (semibold, proportional figures). The icon sits
 * in a soft pastel chip; `tone` picks the pastel (decoration only).
 */
export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'lavender',
  to,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  tone?: Pastel
  to?: string
}) {
  const body = (
    <>
      <span className="@container block">
        {/* In a narrow tile the icon moves above the label, which then has the whole width; a
            little sooner on a phone, where "Pengembangan" has to fit. The row is as high as the
            longest label beside it, so the icons stay level. */}
        <span className="flex h-full items-center gap-2 text-sm text-ink-muted @max-[8.25rem]:flex-col @max-[8.25rem]:items-start max-sm:@max-[8.75rem]:flex-col max-sm:@max-[8.75rem]:items-start">
          {Icon && (
            <span
              className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ${PASTEL_CHIP[tone]}`}
            >
              <Icon aria-hidden="true" className="size-4" />
            </span>
          )}
          {label}
        </span>
      </span>
      <span className="block text-3xl font-semibold tracking-tight">{value}</span>
      {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
    </>
  )
  // Label, number and note sit on rows shared with the tiles beside it (subgrid), so the
  // numbers of a row line up even when one label wraps onto two lines.
  const base =
    'row-span-3 grid grid-rows-subgrid gap-y-1 rounded-xl border border-line bg-surface p-4 shadow-xs'
  return to ? (
    <Link
      to={to}
      className={`${base} hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-sm`}
    >
      {body}
    </Link>
  ) : (
    <div className={base}>{body}</div>
  )
}
