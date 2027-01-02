import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_SOURCE_KINDS,
  DEFECT_STATUSES,
  type BulkResult,
  type DefectListItem,
  type DefectListRow,
  type DefectStatus,
} from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Globe, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { BugPublicTab } from '../components/bugs/BugPublicTab'
import { PublicReportsTab } from '../components/bugs/PublicReportsTab'
import { Badge } from '../components/ui/Badge'
import { Tabs } from '../components/ui/Tabs'
import { invalidateStructure, useBugReporting, usePublicReports } from '../hooks/structure-queries'
import { BugBulkActions } from '../components/bulk/BugBulkActions'
import { BulkTools } from '../components/bulk/BulkTools'
import { EvidenceCell, EvidenceMark } from '../components/evidence/EvidenceThumbs'
import { DataMenu } from '../components/transfer/DataMenu'
import { BulkReport } from '../components/ui/BulkBar'
import {
  DefectPriorityBadge,
  DefectStatusBadge,
  SeverityBadge,
} from '../components/status/StatusBadges'
import { ButtonLink } from '../components/ui/Button'
import { ChipFilter } from '../components/ui/ChipFilter'
import { FilterBar, SearchField, SelectFilter } from '../components/ui/Filters'
import { PageHeader } from '../components/ui/PageHeader'
import { Pagination } from '../components/ui/Pagination'
import { ResponsiveTable } from '../components/ui/ResponsiveTable'
import { Section } from '../components/ui/Section'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useCan } from '../hooks/permissions'
import {
  invalidateDefectData,
  useCurrentUser,
  useCycles,
  useDefects,
  useMembers,
  useModules,
  useProject,
} from '../hooks/queries'
import { useRowSelection } from '../hooks/use-row-selection'
import { useSelectMatching } from '../hooks/use-select-matching'
import { oneOf, projectPath, useProjectCode, useUrlFilters } from '../hooks/route-state'
import { formatShortDateTime, toLocale } from '../lib/format'
import type { DefectQuery } from '../services/data-source'
import { useDataSource } from '../services/use-data-source'

const FILTER_KEYS = [
  'q',
  'status',
  'severity',
  'priority',
  'assignee',
  'cycle',
  'module',
  'source',
] as const
const STATUS_FILTERS: readonly (DefectStatus | 'open')[] = ['open', ...DEFECT_STATUSES]
/** The statuses people look for most, one tap away. */
const QUICK_STATUSES: readonly (DefectStatus | 'open')[] = ['open', 'READY_FOR_RETEST', 'CLOSED']

/** Where a problem is, on a line of its own: a public report has a feature but no Fase. */
function FeatureLine({ row }: { row: DefectListItem }) {
  if (!row.module) return null
  return <span className="w-full text-xs break-words text-ink-muted">{row.module.name}</span>
}

/** One list for every source (ADR 0033); only what the public sent is marked. */
function PublicMark({ row }: { row: DefectListItem }) {
  const { t } = useTranslation()
  if (row.source_kind !== 'PUBLIC') return null
  return <Badge tone="info" icon={Globe} label={t('codes.defectSource.PUBLIC')} />
}

/** The problem list of the project with its filters and bulk actions. */
function BugList() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const { values, page, setFilter, setPage, reset, active } = useUrlFilters(FILTER_KEYS)
  const can = useCan(code)
  const me = useCurrentUser()
  const members = useMembers(code)
  const cycles = useCycles(code)
  const modules = useModules(code)
  // The report of the last Ubah Sekaligus. BulkTools shows the report of Hapus Sekaligus
  // itself; `round` remounts it after each change so its older delete report goes away and
  // only one outcome is on screen at a time.
  const [report, setReport] = useState<BulkResult | null>(null)
  const [round, setRound] = useState(0)
  const assignee = values.assignee === 'me' ? me.data?.id : values.assignee || undefined
  // One filter for the page and for "Pilih Semua Hasil Saringan", so both mean the same rows.
  const filters: DefectQuery = {
    q: values.q || undefined,
    status: oneOf(STATUS_FILTERS, values.status),
    severity: oneOf(DEFECT_SEVERITIES, values.severity),
    priority: oneOf(DEFECT_PRIORITIES, values.priority),
    assigned_to: assignee,
    cycle: values.cycle || undefined,
    module: values.module || undefined,
    source: oneOf(DEFECT_SOURCE_KINDS, values.source),
  }
  const defects = useDefects(code, { ...filters, page })
  // Search and the status chips are always in view; the rest sit behind "Saring lebih
  // lanjut" and count here while in use (a quick status is already visible as a chip).
  const quickStatus = QUICK_STATUSES.includes(values.status as DefectStatus | 'open')
  const moreActive = [
    quickStatus ? '' : values.status,
    values.severity,
    values.priority,
    values.assignee,
    values.cycle,
    values.module,
    values.source,
  ].filter(Boolean).length
  const canEdit = can('defect.update')
  const canDelete = can('defect.delete')
  // The checkboxes are for whoever may change or delete problems together (ADR 0013, 0032).
  const canBulk = canEdit || canDelete
  const selected = useRowSelection<DefectListItem>(
    defects.data?.data ?? [],
    (row) => row.id,
    {
      row: (row) => t('bulk.selectRow', { code: row.bug_code }),
      all: t('bulk.selectPage'),
    },
    JSON.stringify(values),
  )
  const matching = useSelectMatching(
    defects.data?.total,
    (pageNumber, pageSize) =>
      ds.listDefects(code, { ...filters, page: pageNumber, page_size: pageSize }),
    selected.selectRows,
  )

  return (
    <>
      <FilterBar
        onReset={active ? reset : undefined}
        moreActive={moreActive}
        more={
          <>
            <SelectFilter
              label={t('filters.status')}
              value={values.status}
              onChange={(value) => setFilter('status', value)}
              options={STATUS_FILTERS.map((s) => ({
                value: s,
                label: s === 'open' ? t('filters.openOnly') : t(`codes.defectStatus.${s}`),
              }))}
            />
            <SelectFilter
              label={t('filters.severity')}
              value={values.severity}
              onChange={(value) => setFilter('severity', value)}
              options={DEFECT_SEVERITIES.map((s) => ({
                value: s,
                label: t(`codes.severity.${s}`),
              }))}
            />
            <SelectFilter
              label={t('filters.priority')}
              value={values.priority}
              onChange={(value) => setFilter('priority', value)}
              options={DEFECT_PRIORITIES.map((p) => ({
                value: p,
                label: t(`codes.defectPriority.${p}`),
              }))}
            />
            <SelectFilter
              label={t('pages.bugs.assigneeFilter')}
              value={values.assignee}
              onChange={(value) => setFilter('assignee', value)}
              options={[
                ...(me.data ? [{ value: 'me', label: t('pages.bugs.mine') }] : []),
                { value: 'none', label: t('pages.bugs.unassigned') },
                ...(members.data ?? [])
                  .filter((m) => m.role_code !== 'VIEWER')
                  .map((m) => ({ value: m.user.id, label: m.user.display_name })),
              ]}
            />
            <SelectFilter
              label={t('filters.cycle')}
              value={values.cycle}
              onChange={(value) => setFilter('cycle', value)}
              options={[
                { value: 'none', label: t('pages.bugs.noCycle') },
                ...(cycles.data ?? []).map((cy) => ({
                  value: cy.id,
                  label: `${cy.cycle_code} - ${cy.title}`,
                })),
              ]}
            />
            <SelectFilter
              label={t('filters.module')}
              value={values.module}
              onChange={(value) => setFilter('module', value)}
              options={[
                { value: 'none', label: t('removal.feature.noFeature') },
                ...(modules.data ?? []).map((m) => ({
                  value: m.id,
                  label: `${m.module_code} - ${m.name}`,
                })),
              ]}
            />
            <SelectFilter
              label={t('filters.source')}
              value={values.source}
              onChange={(value) => setFilter('source', value)}
              options={DEFECT_SOURCE_KINDS.map((s) => ({
                value: s,
                label: t(`codes.defectSource.${s}`),
              }))}
            />
          </>
        }
      >
        <SearchField
          label={t('filters.keyword')}
          placeholder={t('pages.bugs.searchPlaceholder')}
          value={values.q}
          onSearch={(value) => setFilter('q', value)}
        />
      </FilterBar>
      <div className="mb-4">
        <ChipFilter
          label={t('filters.status')}
          value={
            QUICK_STATUSES.includes(values.status as DefectStatus | 'open') ? values.status : ''
          }
          onChange={(value) => setFilter('status', value)}
          options={QUICK_STATUSES.map((s) => ({
            value: s,
            label: s === 'open' ? t('filters.openOnly') : t(`codes.defectStatus.${s}`),
          }))}
        />
      </div>

      <Section>
        {defects.isPending && <LoadingState />}
        {defects.isError && (
          <ErrorState error={defects.error} onRetry={() => void defects.refetch()} />
        )}
        {defects.isSuccess && defects.data.total === 0 && (
          <EmptyState
            filtered={active}
            description={active ? t('pages.bugs.emptyFiltered') : t('pages.bugs.empty')}
          />
        )}
        {report && <BulkReport result={report} onClose={() => setReport(null)} />}
        {canBulk && (
          <BulkTools
            key={round}
            noun="defects"
            ids={selected.ids}
            onClear={selected.clear}
            matching={matching}
            // The same refresh as the Hapus button on a problem (DeleteDefectButton).
            onChanged={async () => {
              await invalidateDefectData(queryClient, code)
              await invalidateStructure(queryClient, code)
            }}
            remove={
              canDelete
                ? {
                    run: (ids, dryRun) => ds.bulkDelete(code, 'defects', { ids, dry_run: dryRun }),
                    // The delete report takes the place of the report of an earlier change.
                    onOpen: () => setReport(null),
                  }
                : undefined
            }
          >
            {canEdit && (
              <BugBulkActions
                code={code}
                ids={selected.ids}
                isLead={can('run.assign')}
                onDone={(result) => {
                  setReport(result)
                  setRound((value) => value + 1)
                  selected.clear()
                }}
              />
            )}
          </BulkTools>
        )}
        {defects.isSuccess && defects.data.total > 0 && (
          <div className={defects.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
            <ResponsiveTable<DefectListRow>
              selection={canBulk ? selected.selection : undefined}
              caption={t('pages.bugs.title')}
              rows={defects.data.data}
              rowKey={(row) => row.id}
              rowLink={(row) => projectPath(code, `bugs/${row.id}`)}
              primary={(row) => ({ code: row.bug_code, title: row.title })}
              cardFields={(row) => (
                <>
                  <FeatureLine row={row} />
                  <DefectStatusBadge status={row.status_code} />
                  <SeverityBadge severity={row.severity_code} />
                  <PublicMark row={row} />
                  <EvidenceMark code={code} files={row.evidence} />
                </>
              )}
              columns={[
                {
                  key: 'code',
                  header: t('fields.bugCode'),
                  render: (row) => row.bug_code,
                  className: 'whitespace-nowrap',
                },
                {
                  key: 'title',
                  header: t('fields.title'),
                  render: (row) => (
                    <span className="flex flex-col items-start gap-1">
                      <span className="break-words">{row.title}</span>
                      <FeatureLine row={row} />
                      <PublicMark row={row} />
                    </span>
                  ),
                },
                {
                  // The photos of the problem (ADR 0034).
                  key: 'photos',
                  header: t('fields.photos'),
                  render: (row) => (
                    <EvidenceCell code={code} files={row.evidence} name={row.bug_code} />
                  ),
                  className: 'whitespace-nowrap',
                },
                {
                  key: 'status',
                  header: t('fields.status'),
                  render: (row) => <DefectStatusBadge status={row.status_code} />,
                },
                {
                  key: 'severity',
                  header: t('fields.severity'),
                  render: (row) => <SeverityBadge severity={row.severity_code} />,
                },
                {
                  key: 'priority',
                  header: t('fields.priority'),
                  render: (row) => <DefectPriorityBadge priority={row.priority_code} />,
                  hideBelow: 'lg',
                },
                {
                  key: 'cycle',
                  header: t('fields.cycle'),
                  render: (row) => row.cycle?.cycle_code ?? t('fields.none'),
                  className: 'whitespace-nowrap',
                  hideBelow: 'xl',
                },
                {
                  key: 'assignee',
                  header: t('fields.assignee'),
                  render: (row) => row.assigned_to?.display_name ?? t('fields.none'),
                  hideBelow: 'xl',
                },
                {
                  key: 'updated',
                  header: t('fields.updatedAt'),
                  render: (row) => (
                    <span className="text-ink-muted tabular-nums">
                      {formatShortDateTime(row.updated_at, locale)}
                    </span>
                  ),
                  className: 'whitespace-nowrap',
                  hideBelow: 'xl',
                },
              ]}
            />
            <Pagination
              page={defects.data.page}
              pageSize={defects.data.page_size}
              total={defects.data.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </Section>
    </>
  )
}

/**
 * Bug Reporting (ADR 0019): one problem list per project, filled during UAT and, after
 * go-live, by the public. An Admin also reviews public reports and decides what the public
 * page shows, with its own ON/OFF switch.
 */
export function BugsPage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const can = useCan(code)
  const manager = can('run.write')
  const [params, setParams] = useSearchParams()
  const reports = usePublicReports(code, manager)
  const settings = useBugReporting(code, manager)
  const project = useProject(code)
  const tabs = [
    { id: 'daftar', label: t('bugReporting.tabs.list'), content: <BugList /> },
    ...(manager
      ? [
          {
            id: 'laporan',
            label: t('bugReporting.tabs.reports'),
            count: reports.data?.length ?? 0,
            content: <PublicReportsTab code={code} />,
          },
          {
            id: 'publik',
            label: t('bugReporting.tabs.public'),
            content: settings.isSuccess ? (
              <BugPublicTab
                key={JSON.stringify(settings.data)}
                code={code}
                projectName={project.data?.name ?? code}
                settings={settings.data}
              />
            ) : settings.isError ? (
              <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
            ) : (
              <LoadingState rows={4} />
            ),
          },
        ]
      : []),
  ]
  const active = params.get('tab') ?? 'daftar'
  const isPublic = settings.data?.is_public ?? false
  return (
    <>
      <PageHeader
        title={t('bugReporting.title')}
        subtitle={t('bugReporting.subtitle')}
        crumbs={[{ label: code, to: projectPath(code) }, { label: t('bugReporting.title') }]}
        badges={
          manager && settings.isSuccess ? (
            <Badge
              tone={isPublic ? 'success' : 'muted'}
              label={isPublic ? t('bugReporting.publicOn') : t('bugReporting.publicOff')}
            />
          ) : undefined
        }
        actions={
          <>
            {can('report.export') && (
              <DataMenu
                code={code}
                exports={[
                  { what: 'bugs', format: 'xlsx', label: t('transfer.items.bugs') },
                  { what: 'bugs', format: 'zip', label: t('transfer.items.bugsZip') },
                ]}
                imports={[{ kind: 'bugs', label: t('transfer.importTitle.bugs') }]}
              />
            )}
            {isPublic && (
              <Link
                to={`/publik/masalah/${encodeURIComponent(code)}`}
                target="_blank"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold hover:bg-neutral-soft"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
                {t('workshop.publicPage')}
              </Link>
            )}
            {can('defect.create') && (
              <ButtonLink to={projectPath(code, 'bugs/new')} icon={Plus}>
                {t('pages.bugs.newBug')}
              </ButtonLink>
            )}
          </>
        }
      />
      {tabs.length === 1 ? (
        <BugList />
      ) : (
        <Tabs
          label={t('bugReporting.tabsLabel')}
          tabs={tabs}
          active={tabs.some((tab) => tab.id === active) ? active : 'daftar'}
          onChange={(id) => setParams({ tab: id }, { replace: true })}
        />
      )}
    </>
  )
}
