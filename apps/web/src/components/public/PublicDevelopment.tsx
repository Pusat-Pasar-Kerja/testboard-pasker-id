import type { DevStage, PublicDevFeatureDto, PublicDevProjectDto } from '@testboard/shared'
import { Hammer, ListTodo, Rocket, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { usePublicDevelopment } from '../../hooks/development-queries'
import { formatNumber, toLocale } from '../../lib/format'
import { StatTile } from '../charts/StatTile'
import { DevStageBadge } from '../status/StatusBadges'
import { ErrorState } from '../ui/States'

/** Released first: what is done, then what is being built, then what waits. */
const STAGE_TILES: { stage: DevStage; icon: LucideIcon; tone: 'mint' | 'sky' | 'lavender' }[] = [
  { stage: 'PRODUCTION', icon: Rocket, tone: 'mint' },
  { stage: 'DEVELOPMENT', icon: Hammer, tone: 'sky' },
  { stage: 'BACKLOG', icon: ListTodo, tone: 'lavender' },
]

/** The Fitur by Phase label, in the server's order (Fase 1, Fase 2, …, none last). */
function byPhase(features: readonly PublicDevFeatureDto[]) {
  const groups: { label: string | null; features: PublicDevFeatureDto[] }[] = []
  for (const feature of features) {
    const label = feature.phase_label?.trim() || null
    const group = groups.find((g) => g.label === label)
    if (group) group.features.push(feature)
    else groups.push({ label, features: [feature] })
  }
  return groups
}

function ProjectProgress({ item }: { item: PublicDevProjectDto }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const none = t('public.development.noTarget')
  const total = STAGE_TILES.reduce((sum, tile) => sum + (item.counts[tile.stage] ?? 0), 0)
  return (
    <li className="rounded-2xl border border-line bg-surface p-6 shadow-xs">
      <h3 className="mb-4 text-xl leading-tight font-bold">{item.project.name}</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STAGE_TILES.map((tile) => (
          <StatTile
            key={tile.stage}
            icon={tile.icon}
            tone={tile.tone}
            label={t(`codes.devStage.${tile.stage}`)}
            value={formatNumber(item.counts[tile.stage] ?? 0, locale)}
            hint={t('public.development.ofTotal', {
              count: total,
              total: formatNumber(total, locale),
            })}
          />
        ))}
      </div>
      {byPhase(item.features).map((group) => {
        const name = group.label ?? t('public.development.noPhase')
        return (
          <section key={group.label ?? 'none'} className="@container mt-6">
            <h4 className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold">
              {name}
              <span className="text-sm font-normal text-ink-muted">
                {t('public.development.featureCount', { count: group.features.length })}
              </span>
            </h4>
            <table className="mt-2 hidden w-full border-collapse text-left text-sm @xl:table">
              <caption className="sr-only">
                {t('public.development.tableCaption', { phase: name })}
              </caption>
              <thead>
                <tr className="border-b border-line text-xs tracking-wide text-ink-muted uppercase">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('public.development.col.feature')}
                  </th>
                  <th scope="col" className="w-48 px-3 py-2 font-medium">
                    {t('public.development.col.stage')}
                  </th>
                  <th scope="col" className="w-44 py-2 pl-3 font-medium">
                    {t('public.development.col.target')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.features.map((feature, index) => (
                  <tr key={index} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3 font-medium break-words">{feature.name}</td>
                    <td className="px-3 py-2.5">
                      <DevStageBadge stage={feature.stage} />
                    </td>
                    <td className="py-2.5 pl-3 text-ink-muted">{feature.target_text ?? none}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 divide-y divide-line @xl:hidden" aria-label={name}>
              {group.features.map((feature, index) => (
                <li key={index} className="py-3">
                  <p className="font-medium break-words">{feature.name}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
                    <DevStageBadge stage={feature.stage} />
                    <span>
                      {t('public.development.col.target')}: {feature.target_text ?? none}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </li>
  )
}

/**
 * Progres Pengembangan on the public home page (ADR 0030): the Fitur each project chose to show,
 * with only their name, Fase, stage and target. Nothing else of the workbook leaves the
 * workspace: no percentages, product owners, priorities or follow-ups.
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
