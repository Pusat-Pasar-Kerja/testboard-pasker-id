import {
  comparePhaseLabels,
  type DevStage,
  type PublicDevFeatureDto,
  type PublicDevProjectDto,
} from '@testboard/shared'
import { Hammer, ListTodo, Rocket, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePublicDevelopment } from '../../hooks/development-queries'
import { formatNumber, toLocale } from '../../lib/format'
import { StatTile } from '../charts/StatTile'
import { FilterBar, SearchField, SelectFilter } from '../ui/Filters'
import { EmptyState, ErrorState } from '../ui/States'
import { ProgressTable } from './ProgressTable'
import { ROW_COLOUR, ROW_COLOURS, rowColourOf, type RowColour } from './row-colours'

/** Released first: what is done, then what is being built, then what waits. */
const STAGE_TILES: { stage: DevStage; icon: LucideIcon; tone: 'mint' | 'sky' | 'lavender' }[] = [
  { stage: 'PRODUCTION', icon: Rocket, tone: 'mint' },
  { stage: 'DEVELOPMENT', icon: Hammer, tone: 'sky' },
  { stage: 'BACKLOG', icon: ListTodo, tone: 'lavender' },
]

/** A handful of Fitur is read at a glance; only a longer list gets a search and filters. */
const FILTERS_FROM = 6
const NO_PHASE = '-'

/** What the row colours mean; only the colours that are in the table. */
function Legend({ features }: { features: PublicDevFeatureDto[] }) {
  const { t } = useTranslation()
  const name: Record<RowColour, string> = {
    released: t('codes.devStage.PRODUCTION'),
    building: t('codes.devStage.DEVELOPMENT'),
    held: t('codes.devStatus.ON_HOLD'),
    waiting: t('codes.devStage.BACKLOG'),
  }
  const used = ROW_COLOURS.filter((colour) => features.some((f) => rowColourOf(f) === colour))
  return (
    <ul
      aria-label={t('public.development.legend')}
      className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted"
    >
      {used.map((colour) => (
        <li key={colour} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-3.5 rounded border border-line-strong ${ROW_COLOUR[colour]}`}
          />
          {name[colour]}
        </li>
      ))}
    </ul>
  )
}

function ProjectProgress({ item }: { item: PublicDevProjectDto }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const [q, setQ] = useState('')
  const [phase, setPhase] = useState('')
  const [stage, setStage] = useState('')
  const total = item.features.length
  const phaseOf = (feature: PublicDevFeatureDto) => feature.phase?.trim() || NO_PHASE
  const phases = item.columns.includes('phase')
    ? [...new Set(item.features.map(phaseOf))].sort((a, b) =>
        comparePhaseLabels(a === NO_PHASE ? null : a, b === NO_PHASE ? null : b),
      )
    : []
  const needle = q.trim().toLocaleLowerCase(locale)
  const shown = item.features.filter(
    (feature) =>
      (!phase || phaseOf(feature) === phase) &&
      (!stage || feature.stage === stage) &&
      (!needle ||
        [feature.name, feature.code, feature.release, feature.owner].some((text) =>
          text?.toLocaleLowerCase(locale).includes(needle),
        )),
  )
  const filtering = Boolean(needle || phase || stage)
  const reset = () => {
    setQ('')
    setPhase('')
    setStage('')
  }
  return (
    <li className="rounded-2xl border border-line bg-surface shadow-xs">
      <div className="p-4 sm:p-6 sm:pb-4">
        <h3 className="mb-4 text-xl leading-tight font-bold">{item.project.name}</h3>
        {item.counts && (
          <div className="@container">
            <div className="grid grid-cols-1 gap-3 @xl:grid-cols-3">
              {STAGE_TILES.map((tile) => (
                <StatTile
                  key={tile.stage}
                  icon={tile.icon}
                  tone={tile.tone}
                  label={t(`codes.devStage.${tile.stage}`)}
                  value={formatNumber(item.counts?.[tile.stage] ?? 0, locale)}
                  hint={t('public.development.ofTotal', {
                    count: total,
                    total: formatNumber(total, locale),
                  })}
                />
              ))}
            </div>
          </div>
        )}
        {total >= FILTERS_FROM && (
          <div className={item.counts ? 'mt-5' : ''}>
            <FilterBar onReset={filtering ? reset : undefined}>
              <SearchField
                label={t('filters.keyword')}
                placeholder={t('public.development.search')}
                value={q}
                onSearch={setQ}
              />
              {phases.length > 1 && (
                <SelectFilter
                  label={t('public.development.col.phase')}
                  value={phase}
                  onChange={setPhase}
                  options={phases.map((label) => ({
                    value: label,
                    label: label === NO_PHASE ? t('public.development.noPhase') : label,
                  }))}
                />
              )}
              {item.columns.includes('stage') && (
                <SelectFilter
                  label={t('public.development.col.stage')}
                  value={stage}
                  onChange={setStage}
                  options={STAGE_TILES.map((tile) => ({
                    value: tile.stage,
                    label: t(`codes.devStage.${tile.stage}`),
                  }))}
                />
              )}
            </FilterBar>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {item.counts ? <Legend features={item.features} /> : <span />}
          <p role="status" className="text-xs text-ink-muted">
            {filtering &&
              t('public.development.found', {
                count: shown.length,
                shown: formatNumber(shown.length, locale),
                total: formatNumber(total, locale),
              })}
          </p>
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="px-4 pb-6 sm:px-6">
          <EmptyState description={t('public.development.nothing')} />
        </div>
      ) : (
        <div className="overflow-clip rounded-b-2xl">
          <ProgressTable item={item} features={shown} />
        </div>
      )}
    </li>
  )
}

/**
 * Progres Pengembangan on the public home page (ADR 0030, ADR 0035): the Fitur each project chose
 * to show, in one table like the team's own sheet, with the columns an admin switched on. Tindak
 * Lanjut and every other column stay in the workspace.
 */
export function PublicDevelopment() {
  const { t } = useTranslation()
  const development = usePublicDevelopment()
  const scrolled = useRef(false)
  const data = development.data

  // "Lihat di Publik" links here (…/publik#pengembangan); the section appears after loading.
  useEffect(() => {
    if (scrolled.current || !data?.length || window.location.hash !== '#pengembangan') return
    scrolled.current = true
    document.getElementById('pengembangan')?.scrollIntoView?.({ block: 'start' })
  }, [data])

  if (development.isPending || (data && data.length === 0)) return null
  return (
    <section id="pengembangan" aria-labelledby="pengembangan-title" className="mt-10 scroll-mt-24">
      <h2 id="pengembangan-title" className="text-2xl font-bold">
        {t('public.development.title')}
      </h2>
      <p className="mt-1 text-ink-muted">{t('public.development.subtitle')}</p>
      <div className="mt-5">
        {development.isError && (
          <ErrorState error={development.error} onRetry={() => void development.refetch()} />
        )}
        {data && (
          <ul className="space-y-5">
            {data.map((item) => (
              <ProjectProgress key={item.project.code} item={item} />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
