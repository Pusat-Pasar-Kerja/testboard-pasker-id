import { DEV_STATUSES, devPercent, devPhaseGroups, type DevItemDto } from '@testboard/shared'
import { Boxes, Gauge, Hammer, Plus, Rocket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { StatTile } from '../components/charts/StatTile'
import { DevItemFormDialog } from '../components/development/DevItemFormDialog'
import { PercentBar } from '../components/development/PercentBar'
import { DevStatusBadge } from '../components/status/StatusBadges'
import { DataMenu } from '../components/transfer/DataMenu'
import { Button } from '../components/ui/Button'
import { ChipFilter } from '../components/ui/ChipFilter'
import { FilterBar, SearchField, SelectFilter } from '../components/ui/Filters'
import { PageHeader } from '../components/ui/PageHeader'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useDevItems } from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { averageProgress, devPhaseKey, inDevPhase, NO_DEV_PHASE } from '../lib/development'
import { formatNumber, formatPercent, toLocale } from '../lib/format'

/**
 * Pengembangan (ADR 0029): the rows of the team's progress workbook. Each row heads one or
 * more Fitur in any Fase; QA % and UAT % come from their test results once they have
 * scenarios. Every member reads it; the leads add, import, change and delete rows.
 */
export function DevelopmentPage() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const can = useCan(code)
  const writer = can('devitem.write')
  const exporter = can('report.export')
  const items = useDevItems(code)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const phase = params.get('fase') ?? ''
  const status = params.get('status') ?? ''
  const query = params.get('q') ?? ''
  const creating = writer && params.get('baru') === '1'
  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  // Opening adds a step to the history, so Back (also on a phone) closes the dialog.
  const openCreate = () =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('baru', '1')
      return next
    })

  const all = items.data ?? []
  const groups = devPhaseGroups(all)
  const phaseName = (key: string) => (key === NO_DEV_PHASE ? t('nav.devNoPhase') : key)
  const inPhase = phase ? all.filter((i) => inDevPhase(i, phase)) : all
  const needle = query.toLocaleLowerCase('id')
  const shown = inPhase.filter(
    (i) =>
      (!status || i.status === status) &&
      (!needle ||
        i.code.toLocaleLowerCase('id').includes(needle) ||
        i.title.toLocaleLowerCase('id').includes(needle)),
  )
  const count = (stage: DevItemDto['stage']) => inPhase.filter((i) => i.stage === stage).length
  const average = averageProgress(inPhase)
  const percent = (value: number | null) =>
    value === null ? t('fields.none') : formatPercent(value, locale, 2)

  const newButton = writer && (
    <Button icon={Plus} onClick={openCreate}>
      {t('development.new')}
    </Button>
  )

  return (
    <>
      <PageHeader
        title={t('development.title')}
        subtitle={t('development.subtitle')}
        crumbs={[
          { label: code, to: projectPath(code) },
          phase
            ? { label: t('development.title'), to: projectPath(code, 'pengembangan') }
            : { label: t('development.title') },
          ...(phase ? [{ label: phaseName(phase) }] : []),
        ]}
        actions={
          (exporter || writer) && (
            <>
              <DataMenu
                code={code}
                exports={
                  exporter
                    ? [{ what: 'devitems', format: 'xlsx', label: t('transfer.items.devitems') }]
                    : []
                }
                imports={
                  writer ? [{ kind: 'devitems', label: t('transfer.importTitle.devitems') }] : []
                }
              />
              {newButton}
            </>
          )
        }
      />
      {items.isPending && <LoadingState rows={6} />}
      {items.isError && <ErrorState error={items.error} onRetry={() => void items.refetch()} />}
      {items.isSuccess && all.length === 0 && (
        <EmptyState
          title={t('development.emptyTitle')}
          description={writer ? t('development.emptyBody') : t('development.emptyMemberBody')}
          action={newButton || undefined}
        />
      )}
      {items.isSuccess && all.length > 0 && (
        <div className="space-y-5">
          <section aria-label={t('development.summary.heading')}>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile
                icon={Boxes}
                tone="lavender"
                label={t('development.summary.total')}
                value={formatNumber(inPhase.length, locale)}
                hint={t('development.summary.backlogHint', { count: count('BACKLOG') })}
              />
              <StatTile
                icon={Rocket}
                tone="mint"
                label={t('development.summary.released')}
                value={formatNumber(count('PRODUCTION'), locale)}
              />
              <StatTile
                icon={Hammer}
                tone="sky"
                label={t('development.summary.inDevelopment')}
                value={formatNumber(count('DEVELOPMENT'), locale)}
              />
              <StatTile
                icon={Gauge}
                tone="butter"
                label={t('development.summary.averageProgress')}
                value={average === null ? t('fields.none') : formatPercent(average, locale, 0)}
              />
            </div>
          </section>
          <div className="space-y-3">
            {groups.length > 1 && (
              <ChipFilter
                label={t('development.filters.phase')}
                value={phase}
                onChange={(value) => setParam('fase', value)}
                allLabel={t('development.filters.allPhases')}
                options={groups.map((g) => ({
                  value: devPhaseKey(g.label),
                  label: g.label ?? t('nav.devNoPhase'),
                  count: g.items.length,
                }))}
              />
            )}
            <FilterBar
              onReset={
                status || query
                  ? () =>
                      setParams(
                        (prev) => {
                          const next = new URLSearchParams(prev)
                          next.delete('status')
                          next.delete('q')
                          return next
                        },
                        { replace: true },
                      )
                  : undefined
              }
            >
              <SearchField
                label={t('development.filters.search')}
                placeholder={t('development.filters.searchPlaceholder')}
                value={query}
                onSearch={(value) => setParam('q', value)}
              />
              <SelectFilter
                label={t('development.filters.status')}
                value={status}
                onChange={(value) => setParam('status', value)}
                allLabel={t('development.filters.allStatuses')}
                options={DEV_STATUSES.filter((s) => inPhase.some((i) => i.status === s)).map(
                  (s) => ({
                    value: s,
                    label: `${t(`codes.devStatus.${s}`)} (${inPhase.filter((i) => i.status === s).length})`,
                  }),
                )}
              />
            </FilterBar>
          </div>
          {shown.length === 0 ? (
            <EmptyState filtered description={t('development.noMatchBody')} />
          ) : (
            <ResponsiveTable
              rows={shown}
              caption={t('development.title')}
              rowKey={(row) => row.id}
              rowLink={(row) => projectPath(code, `pengembangan/${row.id}`)}
              primary={(row) => ({ code: row.code, title: row.title })}
              cardFields={(row) => (
                <>
                  <DevStatusBadge status={row.status} />
                  {row.phase_label && (
                    <span className="text-xs text-ink-muted">{row.phase_label}</span>
                  )}
                  <span className="text-xs text-ink-muted tabular-nums">
                    {t('development.col.progress')} {percent(row.progress_pct)} ·{' '}
                    {t('development.col.qa')} {percent(devPercent(row, 'qa').value)} ·{' '}
                    {t('development.col.uat')} {percent(devPercent(row, 'uat').value)}
                  </span>
                </>
              )}
              columns={[
                {
                  key: 'code',
                  header: t('development.col.code'),
                  render: (row) => row.code,
                  className: 'whitespace-nowrap',
                },
                {
                  key: 'title',
                  header: t('development.col.title'),
                  render: (row) => (
                    <span className="block min-w-44">
                      <span className="block font-medium">{row.title}</span>
                      {row.release_label && (
                        <span className="block text-xs text-ink-muted">{row.release_label}</span>
                      )}
                    </span>
                  ),
                },
                {
                  key: 'phase',
                  header: t('development.col.phase'),
                  render: (row) => row.phase_label ?? t('fields.none'),
                  hideBelow: 'xl',
                  className: 'whitespace-nowrap',
                },
                {
                  key: 'status',
                  header: t('development.col.status'),
                  render: (row) => <DevStatusBadge status={row.status} />,
                },
                {
                  key: 'progress',
                  header: t('development.col.progress'),
                  render: (row) => <PercentBar value={row.progress_pct} />,
                },
                {
                  key: 'qa',
                  header: t('development.col.qa'),
                  render: (row) => <AutoPercent item={row} which="qa" />,
                },
                {
                  key: 'uat',
                  header: t('development.col.uat'),
                  render: (row) => <AutoPercent item={row} which="uat" />,
                },
                {
                  key: 'target',
                  header: t('development.col.target'),
                  render: (row) => row.target_text ?? t('fields.none'),
                  hideBelow: 'xl',
                  className: 'min-w-28',
                },
              ]}
            />
          )}
        </div>
      )}
      {creating && (
        <DevItemFormDialog
          code={code}
          items={all}
          initialPhase={phase && phase !== NO_DEV_PHASE ? phase : null}
          onClose={() => setParam('baru', '')}
          onSaved={(saved) =>
            navigate(projectPath(code, `pengembangan/${saved.id}`), { replace: true })
          }
        />
      )}
    </>
  )
}

/** QA % or UAT %: worked out from the test results when there are scenarios. */
function AutoPercent({ item, which }: { item: DevItemDto; which: 'qa' | 'uat' }) {
  const { t } = useTranslation()
  const shown = devPercent(item, which)
  return (
    <span className="block">
      <PercentBar value={shown.value} />
      {shown.auto && (
        <span className="mt-0.5 block text-[11px] text-ink-muted">{t('development.auto')}</span>
      )}
    </span>
  )
}
