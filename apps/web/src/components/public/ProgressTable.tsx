import type {
  DevPublicColumn,
  PublicDevFeatureDto,
  PublicDevProjectDto,
  PublicDevValues,
} from '@testboard/shared'
import { ChevronsLeftRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate, formatPercent, toLocale } from '../../lib/format'
import { DevPriorityBadge, DevStageBadge, DevStatusBadge } from '../status/StatusBadges'
import { Button } from '../ui/Button'
import { ROW_COLOUR, ROW_SEAM, rowColourOf } from './row-colours'

/** In the workbook the Fitur's name comes right after its ID and Fase. */
const LEAD: readonly DevPublicColumn[] = ['code', 'phase']
const NUMBERS: readonly DevPublicColumn[] = ['progress', 'dev', 'qa', 'uat']
/** How many cards a phone shows before "Tampilkan Semua". */
const FIRST_CARDS = 8
/** "20 Juli 2026": short enough to keep to one line. */
const SHORT_TARGET = 12

/** The narrowest the Fitur's name may get before the table scrolls sideways (min-w-40, in rem). */
const NAME_MIN = 10

/**
 * Whether the chosen columns need more room than the card has: the table then scrolls sideways
 * like a sheet, with the name held right after the ID (`nameFrom`, in pixels). The name is counted
 * at its narrowest, since it gets more room while scrolling.
 */
function useSheetFit(box: RefObject<HTMLElement | null>, name: RefObject<HTMLElement | null>) {
  const [fit, setFit] = useState({ wider: false, nameFrom: 0 })
  useLayoutEffect(() => {
    const table = box.current?.firstElementChild
    if (!box.current || !table) return
    const read = () => {
      // Hidden on a phone, where the cards are shown: nothing to measure.
      if (!box.current?.clientWidth || !name.current) return
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      const others = table.scrollWidth - name.current.offsetWidth
      const wider = others + NAME_MIN * rem > box.current.clientWidth + 1
      const id = name.current.parentElement?.querySelector('[data-column="code"]')
      const nameFrom = id?.getBoundingClientRect().width ?? 0
      setFit((now) =>
        now.wider === wider && now.nameFrom === nameFrom ? now : { wider, nameFrom },
      )
    }
    read()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read)
    observer?.observe(box.current)
    observer?.observe(table)
    return () => observer?.disconnect()
  }, [box, name])
  return fit
}

/** One value as the public reads it; "-" when the team has not filled it in. */
function Value({ column, feature }: { column: DevPublicColumn; feature: PublicDevFeatureDto }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const none = <span className="text-ink-muted">{t('fields.none')}</span>
  const text = (value: string | null | undefined): ReactNode => value ?? none
  const percent = (value: number | null | undefined) =>
    value === null || value === undefined ? none : formatPercent(value, locale, 2)
  switch (column) {
    case 'phase':
    case 'release':
    case 'owner':
      return text(feature[column])
    case 'code':
      return feature.code
    case 'priority':
      return feature.priority ? <DevPriorityBadge priority={feature.priority} onColour /> : none
    case 'stage':
      return feature.stage ? <DevStageBadge stage={feature.stage} onColour /> : none
    case 'status':
      return feature.status ? <DevStatusBadge status={feature.status} onColour /> : none
    case 'target':
      return (
        feature.target ?? <span className="text-ink-muted">{t('public.development.noTarget')}</span>
      )
    case 'updated':
      return feature.updated ? formatDate(feature.updated, locale) : none
    case 'progress':
      return (
        <span className="block">
          <span className="font-semibold">{percent(feature.progress)}</span>
          <span
            aria-hidden="true"
            className="mt-1 block h-1.5 w-14 overflow-hidden rounded-full bg-ink/10"
          >
            <span
              className={`block h-full rounded-full ${(feature.progress ?? 0) >= 100 ? 'bg-success' : 'bg-brand-600'}`}
              style={{ width: `${Math.min(100, Math.max(0, feature.progress ?? 0))}%` }}
            />
          </span>
        </span>
      )
    case 'dev':
    case 'qa':
    case 'uat':
      return percent(feature[column])
    default: {
      const never: never = column
      return never
    }
  }
}

/** Widths that keep a full row on a laptop: what may wrap wraps, pills and codes do not. */
const CELL: Partial<Record<DevPublicColumn, string>> = {
  code: 'font-semibold whitespace-nowrap tabular-nums',
  phase: 'whitespace-nowrap',
  release: 'whitespace-nowrap',
  owner: 'min-w-28',
  target: 'min-w-20',
  updated: 'whitespace-nowrap',
  dev: 'text-right tabular-nums',
  qa: 'text-right tabular-nums',
  uat: 'text-right tabular-nums',
}

/**
 * The public progress table (ADR 0035): one row per Fitur in the workbook's columns and colours.
 * Its blue header stays in view while the page scrolls. When the chosen columns do not fit, the
 * table scrolls sideways with the ID and the name held in place, as in the team's sheet. A phone
 * gets one card per Fitur.
 */
export function ProgressTable({
  item,
  features,
}: {
  item: PublicDevProjectDto
  /** The Fitur left after searching and filtering. */
  features: PublicDevFeatureDto[]
}) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const nameHead = useRef<HTMLTableCellElement>(null)
  const { wider, nameFrom } = useSheetFit(box, nameHead)
  const [allCards, setAllCards] = useState(false)
  const lead = item.columns.filter((column) => LEAD.includes(column))
  const rest = item.columns.filter((column) => !LEAD.includes(column))
  const caption = t('public.development.tableCaption', { project: item.project.name })
  const label = (column: DevPublicColumn) => t(`public.development.col.${column}`)
  const cards = allCards ? features : features.slice(0, FIRST_CARDS)
  // Short targets keep to one line in a wide card, and so does the column's name. One longer target
  // ("September 2026", a note) would take that room from every name, so then they wrap.
  const shortTargets = item.features.every(({ target }) => (target ?? '').length <= SHORT_TARGET)
  const roomy = (column: DevPublicColumn) =>
    column === 'target' && shortTargets ? '@5xl:min-w-25 @5xl:whitespace-nowrap' : ''

  // The shadow does for the header what ROW_SEAM does for the rows.
  const head =
    'bg-brand-700 px-2 py-2.5 align-bottom text-xs leading-tight font-semibold text-white shadow-[1px_0_0_var(--color-brand-700)] first:pl-6 last:pr-6'
  const cellBase = 'border-t border-line px-2 py-3 align-middle first:pl-6 last:pr-6'
  const heldCode = wider ? 'sticky left-0 z-10' : ''
  const heldName = wider ? 'sticky z-10 min-w-56 border-r' : 'min-w-40'
  const nameStyle = wider ? { left: nameFrom } : undefined

  return (
    <div className="@container">
      {wider && (
        <p
          aria-hidden="true"
          className="hidden items-center gap-1.5 px-6 pb-3 text-xs text-ink-muted @3xl:flex"
        >
          <ChevronsLeftRight className="size-3.5" />
          {t('public.development.scrollHint')}
        </p>
      )}
      <div
        ref={box}
        className={`hidden @3xl:block ${wider ? 'overflow-x-auto' : ''}`}
        {...(wider ? { role: 'region', 'aria-label': caption, tabIndex: 0 } : {})}
      >
        <table className="w-full border-separate border-spacing-0 text-left text-[0.8125rem]">
          <caption className="sr-only">{caption}</caption>
          {/* Right under the website's own header; inside a sideways scroll it cannot stay. */}
          <thead className={`bg-brand-700 ${wider ? '' : 'sticky top-17 z-10'}`}>
            <tr>
              {lead.map((column) => (
                <th
                  key={column}
                  scope="col"
                  data-column={column}
                  className={`${head} ${CELL[column] ?? ''} ${column === 'code' ? heldCode : ''}`}
                >
                  {label(column)}
                </th>
              ))}
              <th
                ref={nameHead}
                scope="col"
                className={`${head} border-white/20 ${heldName}`}
                style={nameStyle}
              >
                {t('public.development.col.feature')}
              </th>
              {rest.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={`${head} ${NUMBERS.includes(column) ? 'whitespace-nowrap' : ''} ${NUMBERS.includes(column) && column !== 'progress' ? 'text-right' : ''}`}
                >
                  {label(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map((feature, index) => {
              const colour = ROW_COLOUR[rowColourOf(feature)]
              const cell = `${cellBase} ${ROW_SEAM[rowColourOf(feature)]}`
              return (
                <tr key={feature.code ?? index} className={colour}>
                  {lead.map((column) => (
                    <td
                      key={column}
                      className={`${cell} ${CELL[column] ?? ''} ${column === 'code' ? `${heldCode} ${colour}` : ''}`}
                    >
                      <Value column={column} feature={feature} />
                    </td>
                  ))}
                  <th
                    scope="row"
                    className={`${cell} font-semibold break-words ${heldName} ${colour}`}
                    style={nameStyle}
                  >
                    {feature.name}
                  </th>
                  {rest.map((column) => (
                    <td key={column} className={`${cell} ${CELL[column] ?? ''} ${roomy(column)}`}>
                      <Value column={column} feature={feature} />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 pb-4 sm:px-6 @3xl:hidden">
        <ul className="grid gap-3 @xl:grid-cols-2" aria-label={caption}>
          {cards.map((feature, index) => (
            <li
              key={feature.code ?? index}
              className={`@container rounded-xl border border-line p-4 ${ROW_COLOUR[rowColourOf(feature)]}`}
            >
              {lead.length > 0 && (
                <p className="flex items-baseline justify-between gap-3 text-xs font-semibold text-brand-700 tabular-nums">
                  {lead.map((column) => (
                    <span key={column} className="break-words">
                      <Value column={column} feature={feature} />
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-0.5 font-semibold break-words">{feature.name}</p>
              <Facts
                columns={rest.filter((column) => !NUMBERS.includes(column))}
                feature={feature}
                className="mt-3 gap-x-3 @3xs:grid-cols-2"
                each="flex items-baseline justify-between gap-2 text-right @3xs:block @3xs:text-left"
              />
              <Facts
                columns={rest.filter((column) => NUMBERS.includes(column))}
                feature={feature}
                className="mt-3 grid-cols-2 gap-x-2 border-t border-ink/10 pt-3 tabular-nums @3xs:grid-cols-[1.25fr_1fr_1fr_1fr]"
              />
            </li>
          ))}
        </ul>
        {features.length > cards.length && (
          <Button
            variant="secondary"
            className="mt-4 w-full max-sm:whitespace-normal"
            onClick={() => setAllCards(true)}
          >
            {t('public.development.showAll', { count: features.length })}
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * The labelled values of one card. On a narrow card, or with large text, the columns become fewer
 * (@3xs), so no label breaks in the middle of a word.
 */
function Facts({
  columns,
  feature,
  className,
  each = '',
}: {
  columns: readonly (keyof PublicDevValues)[]
  feature: PublicDevFeatureDto
  className: string
  /** How a label stands with its value. */
  each?: string
}) {
  const { t } = useTranslation()
  if (columns.length === 0) return null
  return (
    <dl className={`grid gap-y-3 text-sm ${className}`}>
      {columns.map((column) => (
        <div key={column} className={`min-w-0 ${each}`}>
          <dt className="shrink-0 text-xs text-ink-muted">
            {t(`public.development.col.${column}`)}
          </dt>
          <dd className="mt-0.5 break-words">
            <Value column={column} feature={feature} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
