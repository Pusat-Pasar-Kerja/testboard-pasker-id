import {
  DEV_PUBLIC_DEFAULT,
  DEV_STATUSES,
  devPercent,
  devPhaseGroups,
  latestDevRow,
  type BulkResult,
  type BulkSkipped,
  type DevFeatureDto,
  type DevStage,
} from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Boxes,
  Columns3,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  Hammer,
  Plus,
  Rocket,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { BulkTools } from '../components/bulk/BulkTools'
import { StatTile } from '../components/charts/StatTile'
import { DevFeatureFormDialog } from '../components/development/DevFeatureFormDialog'
import { DevPublicSwitch } from '../components/development/DevPublicSwitch'
import { DevRowFormDialog } from '../components/development/DevRowFormDialog'
import { PercentBar } from '../components/development/PercentBar'
import { PublicColumnsDialog } from '../components/development/PublicColumnsDialog'
import { DevStatusBadge } from '../components/status/StatusBadges'
import { DataMenu } from '../components/transfer/DataMenu'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ChipFilter } from '../components/ui/ChipFilter'
import { ConfirmDialog } from '../components/ui/Dialog'
import { FilterBar, SearchField, SelectFilter } from '../components/ui/Filters'
import { SelectField } from '../components/ui/Form'
import { PageHeader } from '../components/ui/PageHeader'
import { ResponsiveTable, type Column } from '../components/ui/ResponsiveTable'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useToast } from '../components/ui/toast-context'
import {
  invalidateDevelopment,
  useDevFeatures,
  useDevPublicColumns,
} from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { invalidateStructure } from '../hooks/structure-queries'
import { useRowSelection } from '../hooks/use-row-selection'
import { apiErrorText } from '../lib/api-errors'
import {
  averageProgress,
  devFeaturePath,
  devLines,
  devPhaseKey,
  inDevPhase,
  NO_DEV_PHASE,
  type DevLine,
} from '../lib/development'
import { DOT, formatNumber, formatPercent, keepTogether, toLocale } from '../lib/format'
import { publicHomeHref } from '../lib/workshop'
import { useDataSource } from '../services/use-data-source'

/**
 * Pengembangan (ADR 0029, ADR 0030): the first parent of the project. Every Fitur is listed,
 * with the rows of the team's progress workbook as in Excel (one Fitur may have several rows);
 * a Fitur without a row yet still has its line. A Fitur joins a Fase from here. Every member
 * reads it; the leads record Fitur, import, add, change and delete rows and choose what the
 * public home page shows.
 */
export function DevelopmentPage() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const can = useCan(code)
  const writer = can('devitem.write')
  const recorder = can('module.manage')
  const manager = can('case.read')
  const exporter = can('report.export')
  // Ticking Fitur (ADR 0032) is for the roles that may show them publicly or delete them.
  const bulk = writer || recorder
  const features = useDevFeatures(code)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [problemsTo, setProblemsTo] = useState('')
  const [params, setParams] = useSearchParams()
  const phase = params.get('fase') ?? ''
  const status = params.get('status') ?? ''
  const query = params.get('q') ?? ''
  const adding = params.get('baru')
  const creatingRow = writer && adding === '1'
  const creatingFeature = recorder && adding === 'fitur'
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
  const open = (what: '1' | 'fitur') =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('baru', what)
      return next
    })

  const all = features.data ?? []
  const lines = devLines(all)
  const groups = devPhaseGroups(all)
  const inPhase = phase ? lines.filter((line) => inDevPhase(line, phase)) : lines
  const scope = [...new Map(inPhase.map((line) => [line.feature.module.id, line.feature])).values()]
  const needle = query.toLocaleLowerCase('id')
  const shown = inPhase.filter(
    (line) =>
      (!status || line.row?.status === status) &&
      (!needle ||
        (line.row?.code ?? '').toLocaleLowerCase('id').includes(needle) ||
        line.feature.module.name.toLocaleLowerCase('id').includes(needle) ||
        line.feature.module.module_code.toLocaleLowerCase('id').includes(needle)),
  )
  const stageCount = (stage: DevStage) =>
    scope.filter((f) => latestDevRow(f)?.stage === stage).length
  const bare = scope.filter((f) => f.rows.length === 0).length
  const average = averageProgress(scope)
  const percent = (value: number | null) =>
    value === null ? t('fields.none') : formatPercent(value, locale, 2)
  const statusCount = (s: string) => inPhase.filter((line) => line.row?.status === s).length

  // A line is a workbook row or a Fitur without one, but the bulk actions work on the Fitur:
  // every line of a Fitur with several rows is ticked together. A new filter starts afresh.
  const picked = useRowSelection<DevLine>(
    shown,
    (line) => line.feature.module.id,
    {
      row: (line) => t('bulk.selectRow', { code: line.feature.module.name }),
      all: t('bulk.selectAll'),
    },
    JSON.stringify([code, phase, status, query]),
  )
  const ticked = new Set(picked.ids)

  /**
   * Halaman Publik through the endpoint of the switch (ADR 0030). A Fitur without a progress row
   * has nothing to show (the switch waits for its first row), so it is not sent when showing
   * and is reported as skipped with the reason.
   */
  const setPublic = async (ids: string[], value: string): Promise<BulkResult> => {
    const on = value === 'show'
    const byId = new Map(all.map((f) => [f.module.id, f]))
    const skipped: BulkSkipped[] = []
    const send: string[] = []
    for (const id of ids) {
      const feature = byId.get(id)
      if (!feature) skipped.push({ id, code: '', reason: 'NOT_FOUND' })
      else if (on && feature.rows.length === 0) {
        skipped.push({ id, code: feature.module.module_code, reason: 'NO_PROGRESS' })
      } else send.push(id)
    }
    if (send.length === 0) return { updated: 0, unchanged: 0, skipped }
    const { changed } = await ds.setDevPublic(code, { module_ids: send, dev_public: on })
    return { updated: changed, unchanged: send.length - changed, skipped }
  }

  // Where the problems of the deleted Fitur go, as in the single delete: a Fitur that stays
  // (never a ticked one, which is deleted too), or none.
  const problemTargets = [
    { value: '', label: t('bulk.deleteDialog.targetFeatureNone') },
    ...all
      .filter((f) => !ticked.has(f.module.id))
      .sort((a, b) => a.module.name.localeCompare(b.module.name, 'id', { numeric: true }))
      .map((f) => ({ value: f.module.id, label: `${f.module.module_code} - ${f.module.name}` })),
  ]
  const problemsTarget = problemTargets.some((option) => option.value === problemsTo)
    ? problemsTo
    : ''

  // The refresh of the single delete (DeleteDevFeatureButton): problems may change Fitur.
  const refreshAfterBulk = () =>
    Promise.all([
      invalidateDevelopment(queryClient, code),
      invalidateStructure(queryClient, code),
      queryClient.invalidateQueries({ queryKey: ['defects', code] }),
    ])

  const newButtons = (
    <>
      {recorder && (
        <Button
          variant={writer ? 'secondary' : 'primary'}
          icon={Plus}
          onClick={() => open('fitur')}
        >
          {t('development.newFeature')}
        </Button>
      )}
      {writer && all.length > 0 && (
        <Button icon={Plus} onClick={() => open('1')}>
          {t('development.newRow')}
        </Button>
      )}
    </>
  )

  const columns: Column<DevLine>[] = [
    {
      key: 'code',
      header: t('development.col.code'),
      render: (line) =>
        line.row ? (
          line.row.code
        ) : (
          <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">
              {t('development.noRowFor', { name: line.feature.module.name })}
            </span>
          </>
        ),
      hideBelow: 'lg',
      className: 'whitespace-nowrap',
    },
    {
      key: 'feature',
      header: t('development.col.feature'),
      render: (line) => (
        <span className="block min-w-44">
          <span className="block font-medium">{line.feature.module.name}</span>
          {line.row?.release_label && (
            <span className="block text-xs text-ink-muted">{line.row.release_label}</span>
          )}
        </span>
      ),
    },
    {
      key: 'phase',
      // A short header ("Fase"): the filter above names it Fase Pengembangan, and a longer
      // header pushes the table past the 1536 px laptop screen (v1.12.0).
      header: t('development.col.phase'),
      render: (line) => line.row?.phase_label ?? t('fields.none'),
      hideBelow: 'xl',
      className: 'whitespace-nowrap',
    },
    {
      key: 'status',
      header: t('development.col.status'),
      render: (line) =>
        line.row ? (
          <DevStatusBadge status={line.row.status} />
        ) : (
          <Badge tone="muted" label={t('development.noProgress')} />
        ),
    },
    {
      key: 'progress',
      header: t('development.col.progress'),
      render: (line) => <PercentBar value={line.row?.progress_pct ?? null} />,
    },
    {
      key: 'qa',
      header: t('development.col.qa'),
      render: (line) => <AutoPercent line={line} which="qa" />,
    },
    {
      key: 'uat',
      header: t('development.col.uat'),
      render: (line) => <AutoPercent line={line} which="uat" />,
    },
    {
      key: 'target',
      header: t('development.col.target'),
      render: (line) => line.row?.target_text ?? t('fields.none'),
      hideBelow: 'xl',
      className: 'min-w-28',
    },
    ...(writer
      ? [
          {
            key: 'public',
            header: t('development.col.public'),
            render: (line: DevLine) => (
              <DevPublicSwitch code={code} feature={line.feature} compact />
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <PageHeader
        title={t('development.title')}
        subtitle={t('development.subtitle')}
        // The Phase chips only filter this list (the menu holds the Fase of TestBoard), so a
        // chosen Phase is no step of its own in the trail (v1.12.0).
        crumbs={[{ label: code, to: projectPath(code) }, { label: t('development.title') }]}
        actions={
          (exporter || writer || recorder) && (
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
              {newButtons}
            </>
          )
        }
      />
      {features.isPending && <LoadingState rows={6} />}
      {features.isError && (
        <ErrorState error={features.error} onRetry={() => void features.refetch()} />
      )}
      {features.isSuccess && all.length === 0 && (
        <EmptyState
          title={t('development.emptyTitle')}
          description={
            writer || recorder ? t('development.emptyBody') : t('development.emptyMemberBody')
          }
          action={recorder ? newButtons : undefined}
        />
      )}
      {features.isSuccess && all.length > 0 && (
        <div className="space-y-5">
          <section aria-label={t('development.summary.heading')}>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile
                icon={Boxes}
                tone="lavender"
                label={t('development.summary.total')}
                value={formatNumber(scope.length, locale)}
                hint={[
                  t('development.summary.backlogHint', { count: stageCount('BACKLOG') }),
                  ...(bare > 0 ? [t('development.summary.noProgressHint', { count: bare })] : []),
                ].join(DOT)}
              />
              <StatTile
                icon={Rocket}
                tone="mint"
                label={t('development.summary.released')}
                value={formatNumber(stageCount('PRODUCTION'), locale)}
              />
              <StatTile
                icon={Hammer}
                tone="sky"
                label={t('development.summary.inDevelopment')}
                value={formatNumber(stageCount('DEVELOPMENT'), locale)}
              />
              <StatTile
                icon={Gauge}
                tone="butter"
                label={t('development.summary.averageProgress')}
                value={average === null ? t('fields.none') : formatPercent(average, locale, 0)}
              />
            </div>
          </section>
          {writer && <PublicBar code={code} features={all} />}
          <div className="space-y-3">
            {groups.length > 1 && (
              <ChipFilter
                label={t('development.filters.phase')}
                value={phase}
                onChange={(value) => setParam('fase', value)}
                options={groups.map((g) => ({
                  value: devPhaseKey(g.label),
                  label: g.label ?? t('development.filters.noPhase'),
                  count: lines.filter((line) => inDevPhase(line, devPhaseKey(g.label))).length,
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
                options={DEV_STATUSES.filter((s) => statusCount(s) > 0).map((s) => ({
                  value: s,
                  label: `${t(`codes.devStatus.${s}`)} (${statusCount(s)})`,
                }))}
              />
            </FilterBar>
          </div>
          {/* Outside the list, so the report stays when the last shown Fitur is deleted. */}
          {bulk && (
            <BulkTools
              noun="dev_features"
              ids={picked.ids}
              onClear={picked.clear}
              onChanged={refreshAfterBulk}
              edit={
                writer
                  ? {
                      fields: [
                        {
                          key: 'dev_public',
                          label: t('bulk.editFields.public'),
                          options: [
                            { value: 'show', label: t('bulk.editFields.show') },
                            { value: 'hide', label: t('bulk.editFields.hide') },
                          ],
                        },
                      ],
                      run: (ids, _field, value) => setPublic(ids, value),
                    }
                  : undefined
              }
              remove={
                recorder
                  ? {
                      run: (ids, dryRun) =>
                        ds.bulkDelete(code, 'dev_features', {
                          ids,
                          dry_run: dryRun,
                          options: { problems_to: problemsTarget || null },
                        }),
                      choiceKey: problemsTarget,
                      onOpen: () => setProblemsTo(''),
                      choices: (
                        <SelectField
                          label={t('bulk.deleteDialog.targetFeature')}
                          value={problemsTarget}
                          onChange={(event) => setProblemsTo(event.target.value)}
                          options={problemTargets}
                        />
                      ),
                    }
                  : undefined
              }
            />
          )}
          {shown.length === 0 ? (
            <EmptyState filtered description={t('development.noMatchBody')} />
          ) : (
            <ResponsiveTable
              rows={shown}
              caption={t('development.title')}
              selection={bulk ? picked.selection : undefined}
              rowKey={(line) => line.key}
              rowLink={(line) => devFeaturePath(code, line.feature, manager)}
              // The name opens the Fitur: a Fitur without progress rows has no ID yet (v1.12.1).
              linkColumn="feature"
              primary={(line) => ({ code: line.row?.code, title: line.feature.module.name })}
              cardFields={(line) => (
                <>
                  {line.row ? (
                    <DevStatusBadge status={line.row.status} />
                  ) : (
                    <Badge tone="muted" label={t('development.noProgress')} />
                  )}
                  {line.row?.phase_label && (
                    <span className="text-xs text-ink-muted">{line.row.phase_label}</span>
                  )}
                  {line.row && (
                    // A line of its own, so every card puts the public badge in the same place.
                    <span className="basis-full text-xs text-ink-muted tabular-nums">
                      {t('development.col.progress')} {percent(line.row.progress_pct)}
                      {DOT}
                      {t('development.col.qa')}{' '}
                      {percent(devPercent(line.row, line.feature.tests, 'qa').value)}
                      {DOT}
                      {t('development.col.uat')}{' '}
                      {percent(devPercent(line.row, line.feature.tests, 'uat').value)}
                    </span>
                  )}
                  {writer && line.feature.dev_public && (
                    <Badge tone="info" label={t('development.public.on')} />
                  )}
                </>
              )}
              columns={columns}
            />
          )}
        </div>
      )}
      {creatingFeature && (
        <DevFeatureFormDialog
          code={code}
          features={all}
          onClose={() => setParam('baru', '')}
          onSaved={(feature) => navigate(devFeaturePath(code, feature, manager), { replace: true })}
        />
      )}
      {creatingRow && (
        <DevRowFormDialog
          code={code}
          features={all}
          initialPhase={phase && phase !== NO_DEV_PHASE ? phase : null}
          onClose={() => setParam('baru', '')}
          onSaved={(feature) => navigate(devFeaturePath(code, feature, manager), { replace: true })}
        />
      )}
    </>
  )
}

/** QA % or UAT %: worked out from the Fitur's test results when there are scenarios. */
function AutoPercent({ line, which }: { line: DevLine; which: 'qa' | 'uat' }) {
  const { t } = useTranslation()
  const shown = devPercent(line.row, line.feature.tests, which)
  return (
    <span className="block">
      <PercentBar value={shown.value} />
      {shown.auto && (
        <span className="mt-0.5 block text-[11px] text-ink-muted">{t('development.auto')}</span>
      )}
    </span>
  )
}

/**
 * How many Fitur the public home page shows and with which columns (ADR 0035), one button for all
 * of them (ADR 0030) and a link to the page itself. Showing all asks first, because it publishes.
 */
function PublicBar({ code, features }: { code: string; features: readonly DevFeatureDto[] }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const showable = features.filter((f) => f.rows.length > 0)
  const shownCount = showable.filter((f) => f.dev_public).length
  const allShown = showable.length > 0 && shownCount === showable.length
  const columns = useDevPublicColumns(code, showable.length > 0).data?.columns
  // As the table reads: the Fitur's name right after its ID and Fase.
  const shownColumns = [
    ...(columns ?? DEV_PUBLIC_DEFAULT).filter((c) => c === 'code' || c === 'phase'),
    'feature' as const,
    ...(columns ?? DEV_PUBLIC_DEFAULT).filter((c) => c !== 'code' && c !== 'phase'),
  ]
    .map((column) => keepTogether(t(`public.development.col.${column}`)))
    .join(', ')

  const save = useMutation({
    mutationFn: (on: boolean) =>
      ds.setDevPublic(code, {
        module_ids: (on ? showable : features.filter((f) => f.dev_public)).map((f) => f.module.id),
        dev_public: on,
      }),
    onSuccess: async (_result, on) => {
      setConfirming(false)
      await invalidateDevelopment(queryClient, code)
      toast.show(
        on
          ? t('development.public.allOn', { count: showable.length })
          : t('development.public.allOff'),
      )
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  if (showable.length === 0) return null
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {t('development.public.shownCount', { count: shownCount, total: showable.length })}
        </p>
        {columns && (
          <p className="mt-0.5 text-xs text-ink-muted">
            {t('development.public.hint', { columns: shownColumns })}
          </p>
        )}
      </div>
      <div className="even-buttons flex shrink-0 flex-wrap gap-2">
        <a
          href={publicHomeHref('#pengembangan')}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('development.public.view')}
          <span className="sr-only">{t('a11y.newTab')}</span>
        </a>
        <Button
          variant="secondary"
          icon={Columns3}
          disabled={!columns}
          onClick={() => setChoosing(true)}
        >
          {t('development.public.columns.button')}
        </Button>
        {allShown ? (
          <Button
            variant="secondary"
            icon={EyeOff}
            loading={save.isPending}
            onClick={() => save.mutate(false)}
          >
            {t('development.public.hideAll')}
          </Button>
        ) : (
          <Button variant="secondary" icon={Eye} onClick={() => setConfirming(true)}>
            {t('development.public.showAll')}
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        tone="primary"
        title={t('development.public.showAllTitle', { count: showable.length })}
        confirmLabel={t('development.public.showAll')}
        busy={save.isPending}
        onConfirm={() => save.mutate(true)}
        onCancel={() => setConfirming(false)}
      >
        <p className="mt-3 text-sm text-ink-muted">
          {t('development.public.hint', { columns: shownColumns })}
        </p>
        <p className="mt-3 text-sm text-ink-muted">{t('development.public.namesHint')}</p>
      </ConfirmDialog>
      {choosing && columns && (
        <PublicColumnsDialog code={code} columns={columns} onClose={() => setChoosing(false)} />
      )}
    </div>
  )
}
