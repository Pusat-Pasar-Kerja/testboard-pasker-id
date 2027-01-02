import {
  TEST_CASE_PRIORITIES,
  TEST_CASE_STATUSES,
  TEST_TYPES,
  type BulkResult,
  type TestCaseListRow,
} from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useCan } from '../../hooks/permissions'
import { useCycles, useModules, useTestCases } from '../../hooks/queries'
import { oneOf, projectPath, useUrlFilters } from '../../hooks/route-state'
import { invalidateStructure } from '../../hooks/structure-queries'
import { useRowSelection } from '../../hooks/use-row-selection'
import { useSelectMatching } from '../../hooks/use-select-matching'
import { DOT, formatShortDateTime, toLocale } from '../../lib/format'
import type { TestCaseQuery } from '../../services/data-source'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'
import { CaseBulkActions } from '../bulk/CaseBulkActions'
import { EvidenceCell, EvidenceMark } from '../evidence/EvidenceThumbs'
import { CaseStatusBadge, ExecutionStatusBadge } from '../status/StatusBadges'
import { BulkReport } from '../ui/BulkBar'
import { ChipFilter } from '../ui/ChipFilter'
import { FilterBar, SearchField, SelectFilter } from '../ui/Filters'
import { Pagination } from '../ui/Pagination'
import { ResponsiveTable } from '../ui/ResponsiveTable'
import { Section } from '../ui/Section'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'

const FILTER_KEYS = ['q', 'cycle', 'module', 'priority', 'type', 'status'] as const

/**
 * Scenarios as a list, with search, simple filters and bulk actions (Salin / Pindahkan ke
 * Fase, Siap, Draf, ..., and Hapus Sekaligus, ADR 0032). Inside a feature folder the Fase and
 * the feature are fixed; on "Semua skenario" they are filters (ADR 0019).
 */
export function ScenarioList({
  code,
  cycle,
  module,
  emptyText,
  emptyAction,
}: {
  code: string
  /** Fixed Fase id ('none' = not in a Fase yet). */
  cycle?: string
  /** Fixed feature code. */
  module?: string
  emptyText?: string
  emptyAction?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const modules = useModules(code)
  const cycles = useCycles(code)
  const can = useCan(code)
  const { values, page, setFilter, setPage, reset, active } = useUrlFilters(FILTER_KEYS)
  const fixedCycle = cycle !== undefined
  const fixedModule = module !== undefined
  // The filter without the page: "Pilih Semua Hasil Saringan" asks for the same rows.
  const query: TestCaseQuery = {
    q: values.q || undefined,
    cycle: cycle ?? (values.cycle || undefined),
    module: module ?? (values.module || undefined),
    priority: oneOf(TEST_CASE_PRIORITIES, values.priority),
    type: oneOf(TEST_TYPES, values.type),
    status: oneOf(TEST_CASE_STATUSES, values.status),
  }
  const cases = useTestCases(code, { ...query, page })
  // What the status, feature, priority, Fase and archive actions did (ADR 0013). Hapus
  // Sekaligus shows its own report inside BulkTools; only one of the two is ever shown.
  const [report, setReport] = useState<BulkResult | null>(null)
  // A new key starts BulkTools afresh, which takes its older delete report away.
  const [round, setRound] = useState(0)
  const canEdit = can('case.write')
  const canDelete = can('case.archive')
  const canBulk = canEdit || canDelete
  const selected = useRowSelection<TestCaseListRow>(
    cases.data?.data ?? [],
    (row) => row.id,
    {
      row: (row) => t('bulk.selectRow', { code: row.case_code }),
      all: t('bulk.selectPage'),
    },
    // The project and a folder's fixed Fase and feature count as filters too, so another
    // folder never carries ticks it does not show.
    JSON.stringify([code, cycle ?? null, module ?? null, values]),
  )
  const matching = useSelectMatching(
    cases.data?.total,
    (pageNumber, pageSize) =>
      ds.listTestCases(code, { ...query, page: pageNumber, page_size: pageSize }),
    selected.selectRows,
  )
  // What the single delete and the single archive refresh (TestCaseActions): untested
  // scenarios are deleted, tested ones archived with their results.
  const refreshAfterDelete = () =>
    Promise.all([
      invalidateStructure(queryClient, code),
      queryClient.invalidateQueries({ queryKey: ['test-case', code] }),
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
    ])

  return (
    <>
      <FilterBar onReset={active ? reset : undefined}>
        <SearchField
          label={t('filters.keyword')}
          placeholder={t('pages.cases.searchPlaceholder')}
          value={values.q}
          onSearch={(value) => setFilter('q', value)}
        />
        {!fixedCycle && (
          <SelectFilter
            label={t('filters.phase')}
            value={values.cycle}
            onChange={(value) => setFilter('cycle', value)}
            options={[
              ...(cycles.data ?? []).map((c) => ({
                value: c.id,
                label: `${c.cycle_code} - ${c.title}`,
              })),
              { value: 'none', label: t('phases.unassigned') },
            ]}
          />
        )}
        {!fixedModule && (
          <SelectFilter
            label={t('filters.module')}
            value={values.module}
            onChange={(value) => setFilter('module', value)}
            options={(modules.data ?? []).map((m) => ({
              value: m.module_code,
              label: m.name,
            }))}
          />
        )}
        <SelectFilter
          label={t('filters.priority')}
          value={values.priority}
          onChange={(value) => setFilter('priority', value)}
          options={TEST_CASE_PRIORITIES.map((p) => ({
            value: p,
            label: t(`codes.casePriority.${p}`),
          }))}
        />
        <SelectFilter
          label={t('filters.type')}
          value={values.type}
          onChange={(value) => setFilter('type', value)}
          options={TEST_TYPES.map((type) => ({ value: type, label: t(`codes.testType.${type}`) }))}
        />
      </FilterBar>
      <div className="mb-4">
        <ChipFilter
          label={t('filters.status')}
          value={values.status}
          onChange={(value) => setFilter('status', value)}
          options={TEST_CASE_STATUSES.map((s) => ({ value: s, label: t(`codes.caseStatus.${s}`) }))}
        />
      </div>

      <Section>
        {/* Above the list or what takes its place, so the outcome stays in view even when the
            last scenarios of a folder were just deleted. */}
        {report && <BulkReport result={report} onClose={() => setReport(null)} />}
        {canBulk && (
          <BulkTools
            key={round}
            noun="scenarios"
            ids={selected.ids}
            onClear={selected.clear}
            matching={matching}
            onChanged={async () => {
              // The delete report replaces an older report of the other actions.
              setReport(null)
              await refreshAfterDelete()
            }}
            remove={
              canDelete
                ? {
                    // Untested scenarios are deleted, tested ones archived with their results;
                    // the dialog names both from the server's check first.
                    run: (ids, dryRun) =>
                      ds.bulkDelete(code, 'scenarios', { ids, dry_run: dryRun }),
                    onOpen: () => setReport(null),
                  }
                : undefined
            }
          >
            {canEdit && (
              <CaseBulkActions
                code={code}
                ids={selected.ids}
                rows={selected.rows}
                onDone={(result) => {
                  setReport(result)
                  selected.clear()
                  setRound((value) => value + 1)
                }}
              />
            )}
          </BulkTools>
        )}
        {cases.isPending && <LoadingState />}
        {cases.isError && <ErrorState error={cases.error} onRetry={() => void cases.refetch()} />}
        {cases.isSuccess && cases.data.total === 0 && (
          <EmptyState
            filtered={active}
            description={
              active ? t('pages.cases.emptyFiltered') : (emptyText ?? t('pages.cases.empty'))
            }
            action={active ? undefined : emptyAction}
          />
        )}
        {cases.isSuccess && cases.data.total > 0 && (
          <div className={cases.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
            <ResponsiveTable<TestCaseListRow>
              selection={canBulk ? selected.selection : undefined}
              caption={t('pages.cases.title')}
              rows={cases.data.data}
              rowKey={(row) => row.id}
              rowLink={(row) => projectPath(code, `test-cases/${row.id}`)}
              primary={(row) => ({ code: row.case_code, title: row.title })}
              cardFields={(row) => (
                <>
                  <ExecutionStatusBadge status={row.latest_result?.result_status ?? 'NOT_RUN'} />
                  <CaseStatusBadge status={row.case_status} />
                  <span className="text-xs text-ink-muted">
                    {[
                      fixedCycle ? null : (row.cycle?.title ?? t('phases.unassigned')),
                      fixedModule ? null : row.module?.name,
                      t(`codes.casePriority.${row.priority_code}`),
                    ]
                      .filter(Boolean)
                      .join(DOT)}
                  </span>
                  <EvidenceMark code={code} files={row.evidence} />
                </>
              )}
              columns={[
                {
                  key: 'code',
                  header: t('fields.caseCode'),
                  render: (row) => row.case_code,
                  className: 'whitespace-nowrap',
                },
                { key: 'title', header: t('fields.title'), render: (row) => row.title },
                {
                  // Filled in or not, from a UAT or without one (ADR 0021).
                  key: 'result',
                  header: t('fields.latestResult'),
                  render: (row) => (
                    <ExecutionStatusBadge status={row.latest_result?.result_status ?? 'NOT_RUN'} />
                  ),
                  className: 'whitespace-nowrap',
                },
                {
                  // The photos testers sent with those results (ADR 0034).
                  key: 'photos',
                  header: t('fields.photos'),
                  render: (row) => (
                    <EvidenceCell code={code} files={row.evidence} name={row.case_code} />
                  ),
                  className: 'whitespace-nowrap',
                },
                ...(fixedCycle
                  ? []
                  : [
                      {
                        key: 'phase',
                        header: t('fields.phase'),
                        render: (row: TestCaseListRow) =>
                          row.cycle?.title ?? (
                            <span className="text-ink-muted">{t('phases.unassigned')}</span>
                          ),
                        className: 'min-w-24',
                        hideBelow: 'lg' as const,
                      },
                    ]),
                ...(fixedModule
                  ? []
                  : [
                      {
                        key: 'module',
                        header: t('fields.feature'),
                        render: (row: TestCaseListRow) => row.module?.name ?? t('fields.none'),
                        className: 'min-w-36',
                      },
                    ]),
                {
                  key: 'priority',
                  header: t('fields.priority'),
                  render: (row) => t(`codes.casePriority.${row.priority_code}`),
                  className: 'whitespace-nowrap',
                  hideBelow: 'lg',
                },
                {
                  key: 'status',
                  header: t('fields.status'),
                  render: (row) => <CaseStatusBadge status={row.case_status} />,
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
                  // With a Fase and a Fitur column too, the names need the room first.
                  hideBelow: fixedCycle && fixedModule ? 'xl' : '2xl',
                },
              ]}
            />
            <Pagination
              page={cases.data.page}
              pageSize={cases.data.page_size}
              total={cases.data.total}
              onPageChange={setPage}
            />
          </div>
        )}
      </Section>
    </>
  )
}
