import { devPercent, type DevItemDto, type DevItemFeatureDto } from '@testboard/shared'
import { Folder, Link2, ListChecks, Pencil } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { DeleteDevItemButton } from '../components/development/DeleteDevItemButton'
import { DevItemFeaturesDialog } from '../components/development/DevItemFeaturesDialog'
import { DevItemFormDialog } from '../components/development/DevItemFormDialog'
import { PercentBar } from '../components/development/PercentBar'
import { DevPriorityBadge, DevStageBadge, DevStatusBadge } from '../components/status/StatusBadges'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { DescriptionList, Section } from '../components/ui/Section'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useDevItem, useDevItems } from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { devPhaseKey } from '../lib/development'
import { formatDate, toLocale } from '../lib/format'
import { UNASSIGNED_PHASE } from '../lib/uat'
import { ApiClientError } from '../services/api-client'

/** One percentage with where it comes from: the test results, or the team's own number. */
function PercentTile({
  label,
  value,
  auto,
  basis,
}: {
  label: string
  value: number | null
  /** QA % and UAT %: worked out from the results, or typed by the team. */
  auto?: boolean
  basis: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-4">
      <p className="text-sm font-medium text-ink-muted">{label}</p>
      <PercentBar value={value} size="lg" />
      {/* Under the bar, so the numbers of all four tiles stay on one line. */}
      {auto !== undefined && value !== null && (
        <Badge
          className="self-start"
          tone={auto ? 'info' : 'muted'}
          label={auto ? t('development.auto') : t('development.typed')}
        />
      )}
      <p className="text-xs text-ink-muted">{basis}</p>
    </li>
  )
}

/** A linked feature: its scenarios, their latest results and the Fase it lives in. */
function FeatureRow({
  code,
  feature,
  linkable,
}: {
  code: string
  feature: DevItemFeatureDto
  linkable: boolean
}) {
  const { t } = useTranslation()
  const tally = (counts: DevItemFeatureDto['qa']) =>
    counts.tried > 0 ? `${counts.passed}/${feature.scenarios}` : t('codes.execution.NOT_RUN')
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 space-y-1">
        <h3 className="font-semibold break-words">{feature.module.name}</h3>
        <p className="text-xs text-ink-muted">
          {feature.module.module_code} ·{' '}
          {t('development.detail.scenarioCount', { count: feature.scenarios })}
        </p>
        <ul className="flex flex-wrap gap-2 pt-1">
          {feature.phases.map((phase) => {
            const name = phase.title ?? t('phases.unassigned')
            const chip =
              'inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs'
            return (
              <li key={phase.id ?? 'none'}>
                {linkable ? (
                  <Link
                    to={projectPath(
                      code,
                      `fase/${phase.id ?? UNASSIGNED_PHASE}/fitur/${feature.module.id}`,
                    )}
                    aria-label={t('development.detail.openFeature', {
                      name: feature.module.name,
                      phase: name,
                    })}
                    className={`${chip} font-medium text-brand-700 hover:bg-brand-50`}
                  >
                    <Folder aria-hidden="true" className="size-3.5 shrink-0" />
                    {name}
                  </Link>
                ) : (
                  <span className={`${chip} text-ink-muted`}>
                    <Folder aria-hidden="true" className="size-3.5 shrink-0" />
                    {name}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <dl className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-1 text-sm md:text-right">
        <dt className="text-ink-muted">{t('development.col.qa')}</dt>
        <dd className="font-semibold tabular-nums">{tally(feature.qa)}</dd>
        <dt className="text-ink-muted">{t('development.col.uat')}</dt>
        <dd className="font-semibold tabular-nums">{tally(feature.uat)}</dd>
      </dl>
    </li>
  )
}

/**
 * One row of Pengembangan (ADR 0029): the workbook's columns, its percentages with where
 * each comes from, and the features it heads. Leads change, link and delete it here.
 */
export function DevItemPage() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const { devItemId = '' } = useParams()
  const can = useCan(code)
  const writer = can('devitem.write')
  const manager = can('case.read')
  const item = useDevItem(code, devItemId)
  const items = useDevItems(code, writer)
  const [editing, setEditing] = useState(false)
  const [linking, setLinking] = useState(false)

  if (item.isPending) return <LoadingState rows={6} />
  if (item.isError) {
    if (item.error instanceof ApiClientError && item.error.status === 404) {
      return <EmptyState description={t('development.detail.notFound')} />
    }
    return <ErrorState error={item.error} onRetry={() => void item.refetch()} />
  }
  const d: DevItemDto = item.data
  const qa = devPercent(d, 'qa')
  const uat = devPercent(d, 'uat')
  const none = t('fields.none')
  const typedBasis = (value: number | null) =>
    value === null ? t('development.detail.basisNone') : t('development.detail.basisTeam')
  const testBasis = (shown: ReturnType<typeof devPercent>) =>
    shown.auto
      ? t('development.detail.basisAuto', { passed: shown.passed, total: shown.total })
      : shown.value === null
        ? t('development.detail.basisNone')
        : t('development.detail.basisTyped')
  const listPath = projectPath(code, 'pengembangan')

  return (
    <>
      <PageHeader
        title={d.title}
        subtitle={[d.code, d.release_label].filter(Boolean).join(' · ')}
        crumbs={[
          { label: code, to: projectPath(code) },
          { label: t('development.title'), to: listPath },
          {
            label: d.phase_label ?? t('nav.devNoPhase'),
            to: `${listPath}?fase=${encodeURIComponent(devPhaseKey(d.phase_label))}`,
          },
          { label: d.code },
        ]}
        badges={
          <>
            <DevStatusBadge status={d.status} />
            {t(`codes.devStage.${d.stage}`) !== t(`codes.devStatus.${d.status}`) && (
              <DevStageBadge stage={d.stage} />
            )}
            {d.priority && <DevPriorityBadge priority={d.priority} />}
          </>
        }
        actions={
          writer && (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                {t('development.edit')}
              </Button>
              <DeleteDevItemButton code={code} item={d} />
            </>
          )
        }
      />
      <div className="space-y-6">
        <Section
          title={t('development.detail.percentHeading')}
          description={t('development.detail.percentNote')}
        >
          <ul
            aria-label={t('development.detail.percentHeading')}
            className="grid grid-cols-2 gap-3 xl:grid-cols-4"
          >
            <PercentTile
              label={t('development.field.progress')}
              value={d.progress_pct}
              basis={typedBasis(d.progress_pct)}
            />
            <PercentTile
              label={t('development.field.dev')}
              value={d.dev_pct}
              basis={typedBasis(d.dev_pct)}
            />
            <PercentTile
              label={t('development.field.qa')}
              value={qa.value}
              auto={qa.auto}
              basis={testBasis(qa)}
            />
            <PercentTile
              label={t('development.field.uat')}
              value={uat.value}
              auto={uat.auto}
              basis={testBasis(uat)}
            />
          </ul>
        </Section>

        <Section title={t('development.detail.infoHeading')}>
          <DescriptionList
            items={[
              { label: t('development.field.code'), value: d.code },
              { label: t('development.field.phase'), value: d.phase_label ?? none },
              { label: t('development.field.release'), value: d.release_label ?? none },
              { label: t('development.field.owner'), value: d.product_owner ?? none },
              {
                label: t('development.field.priority'),
                value: d.priority ? t(`codes.devPriority.${d.priority}`) : none,
              },
              { label: t('development.field.stage'), value: t(`codes.devStage.${d.stage}`) },
              { label: t('development.field.status'), value: t(`codes.devStatus.${d.status}`) },
              { label: t('development.field.target'), value: d.target_text ?? none },
              {
                label: t('development.field.lastUpdate'),
                value: d.last_update_on ? formatDate(d.last_update_on, locale) : none,
              },
              { label: t('development.field.followUp'), value: d.follow_up ?? none, wide: true },
            ]}
          />
        </Section>

        <Section
          title={t('development.detail.featuresHeading')}
          description={t('development.detail.featuresIntro')}
          action={
            writer && (
              <Button variant="secondary" icon={Link2} onClick={() => setLinking(true)}>
                {t('development.detail.manageFeatures')}
              </Button>
            )
          }
        >
          {d.features.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <ListChecks aria-hidden="true" className="size-8 text-line-strong" />
              <p className="max-w-md text-sm text-ink-muted">
                {t('development.detail.featuresEmptyBody')}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {d.features.map((feature) => (
                <FeatureRow
                  key={feature.module.id}
                  code={code}
                  feature={feature}
                  linkable={manager}
                />
              ))}
            </ul>
          )}
        </Section>
      </div>
      {editing && (
        <DevItemFormDialog
          code={code}
          item={d}
          items={items.data ?? [d]}
          onClose={() => setEditing(false)}
        />
      )}
      {linking && <DevItemFeaturesDialog code={code} item={d} onClose={() => setLinking(false)} />}
    </>
  )
}
