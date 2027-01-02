import type { Locale, TestCaseDetail, TestCaseResult } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ClipboardPen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useCan } from '../../hooks/permissions'
import { projectPath } from '../../hooks/route-state'
import { useRowSelection } from '../../hooks/use-row-selection'
import { apiErrorText } from '../../lib/api-errors'
import { DOT, formatDateTime, toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'
import { EvidenceGallery } from '../evidence/EvidenceGallery'
import { ExecutionStatusBadge } from '../status/StatusBadges'
import { Button } from '../ui/Button'
import { DataMenu } from '../transfer/DataMenu'
import { Section } from '../ui/Section'
import { SelectAllRow, SelectBox } from '../ui/SelectBox'
import { EmptyState } from '../ui/States'
import { useToast } from '../ui/toast-context'

/**
 * "Catat hasil" on a scenario (ADR 0021): no UAT needed. The scenario's Fase keeps one
 * routine run for these results; this opens the usual result form inside it.
 */
export function RecordResultButton({ code, testCase }: { code: string; testCase: TestCaseDetail }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const can = useCan(code)
  const toast = useToast()
  const navigate = useNavigate()
  const open = useMutation({
    mutationFn: () => ds.recordWithoutUat(code, testCase.id),
    onSuccess: (target) =>
      navigate(projectPath(code, `runs/${target.run_id}/cases/${target.run_case_id}`)),
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  if (!can('run.write') || testCase.case_status === 'ARCHIVED') return null
  return (
    <Button icon={ClipboardPen} loading={open.isPending} onClick={() => open.mutate()}>
      {t('pages.caseDetail.record')}
    </Button>
  )
}

/** Where and when an attempt was recorded, and by whom. */
function ResultFacts({ result: r, locale }: { result: TestCaseResult; locale: Locale }) {
  const { t } = useTranslation()
  return (
    <span className="min-w-0 flex-1 text-sm">
      <span className="block font-medium">
        {t('pages.caseDetail.attempt', { n: r.attempt_number })}
        {DOT}
        {r.run_kind === 'ROUTINE' ? t('pages.caseDetail.withoutUat') : r.run_name}
      </span>
      <span className="mt-0.5 block text-ink-muted">
        {r.reporter && (
          <>
            {t('reporter.reportedBy', { name: r.reporter.name })}
            {r.reporter.email && <> ({r.reporter.email})</>}
            {DOT}
          </>
        )}
        {r.tested_at ? formatDateTime(r.tested_at, locale) : t('fields.none')}
      </span>
    </span>
  )
}

/**
 * "Hasil Terakhir" at the top of a scenario (ADR 0034): the newest attempt with its photos, so
 * nobody has to guess that the proof sits two clicks further. Nothing shows until somebody has
 * filled the scenario in.
 */
export function LatestResult({
  code,
  testCase,
  onAll,
}: {
  code: string
  testCase: TestCaseDetail
  onAll: () => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const [latest, ...earlier] = testCase.results
  if (!latest) return null
  const before = earlier.reduce((sum, r) => sum + r.files.length, 0)
  return (
    <Section
      title={t('pages.caseDetail.latest')}
      headingLevel={3}
      action={
        earlier.length > 0 && (
          <Button variant="secondary" onClick={onAll}>
            {t('pages.caseDetail.allResults', { count: testCase.results.length })}
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
          <span className="shrink-0">
            <ExecutionStatusBadge status={latest.result_status} />
          </span>
          <ResultFacts result={latest} locale={locale} />
        </div>
        {latest.files.length > 0 ? (
          <EvidenceGallery projectCode={code} files={latest.files} />
        ) : (
          <p className="text-sm text-ink-muted">{t('pages.caseDetail.latestNoPhoto')}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <Link
            to={projectPath(code, `runs/${latest.run_id}/cases/${latest.run_case_id}`)}
            className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand-700 hover:underline"
          >
            {t('pages.caseDetail.openResult')}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
          {before > 0 && (
            <span className="text-ink-muted">
              {t('pages.caseDetail.earlierEvidence', { count: before })}
            </span>
          )}
        </div>
      </div>
    </Section>
  )
}

/**
 * "Hasil": every attempt on the scenario, from every UAT and from "Tanpa UAT", newest first,
 * with who reported it. One place, so anyone can see whether it has been filled in. The people
 * who manage the project can tick attempts and delete them together (Percobaan, ADR 0032).
 */
export function ScenarioResults({ code, testCase }: { code: string; testCase: TestCaseDetail }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const can = useCan(code)
  const results = testCase.results
  // The same permission as the delete button on the result's own page (ADR 0028).
  const canDelete = can('execution.manage')
  // Attempt numbers start again in every UAT, so the name carries where it was recorded.
  const nameOf = (r: TestCaseResult) =>
    `${t('pages.caseDetail.attempt', { n: r.attempt_number })} · ${
      r.run_kind === 'ROUTINE' ? t('pages.caseDetail.withoutUat') : r.run_name
    }`
  const picked = useRowSelection<TestCaseResult>(
    results,
    (r) => r.execution_id,
    { row: (r) => t('bulk.selectRow', { code: nameOf(r) }), all: t('bulk.selectAll') },
    `${code}/${testCase.id}`,
  )

  // One tree for both the list and its empty state, so the report of a delete that took the
  // last attempts stays in view above "nobody has recorded a result".
  return (
    <div className="space-y-3">
      {results.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {can('run.write') && testCase.case_status !== 'ARCHIVED' ? (
            <p className="text-sm text-ink-muted">{t('pages.caseDetail.recordHint')}</p>
          ) : (
            <span />
          )}
          {can('report.export') && (
            <DataMenu
              code={code}
              exports={[
                {
                  what: 'results',
                  format: 'xlsx',
                  label: t('transfer.items.resultsOne'),
                  query: { case: testCase.id },
                },
                {
                  what: 'results',
                  format: 'zip',
                  label: t('transfer.items.resultsOneZip'),
                  query: { case: testCase.id },
                },
              ]}
            />
          )}
        </div>
      )}
      {canDelete && (
        <BulkTools
          noun="executions"
          ids={picked.ids}
          onClear={picked.clear}
          // As the single delete on the result's page: later attempts move up one number and
          // every count that included them changes, so everything is fetched again.
          onChanged={() => queryClient.invalidateQueries()}
          remove={{
            // An attempt in a locked UAT stays (RUN_LOCKED); the dialog names it first.
            run: (ids, dryRun) => ds.bulkDelete(code, 'executions', { ids, dry_run: dryRun }),
          }}
        />
      )}
      {results.length === 0 ? (
        <EmptyState
          description={t('pages.caseDetail.noResults')}
          action={<RecordResultButton code={code} testCase={testCase} />}
        />
      ) : (
        <>
          <div>
            {canDelete && (
              // Indented so its checkbox sits in one column with the checkboxes of the rows.
              <div className="pl-3.5">
                <SelectAllRow selection={picked.selection} />
              </div>
            )}
            <ol className="divide-y divide-line rounded-xl border border-line bg-surface">
              {results.map((r) => (
                <ResultRow
                  key={r.execution_id}
                  code={code}
                  result={r}
                  locale={locale}
                  select={
                    canDelete
                      ? {
                          checked: picked.selection.isSelected(r),
                          onChange: () => picked.selection.onToggle(r),
                          label: t('bulk.selectRow', { code: nameOf(r) }),
                        }
                      : undefined
                  }
                />
              ))}
            </ol>
          </div>
          {results.length >= 100 && (
            <p className="text-xs text-ink-muted">{t('pages.caseDetail.resultsCapped')}</p>
          )}
        </>
      )}
    </div>
  )
}

/**
 * One attempt in the list with its photos under it; the checkbox and the photos sit beside its
 * link, never inside it, so each keeps its own click.
 */
function ResultRow({
  code,
  result: r,
  locale,
  select,
}: {
  code: string
  result: TestCaseResult
  locale: Locale
  /** The checkbox for Hapus Sekaligus; left out for roles that may not delete results. */
  select?: { checked: boolean; onChange: () => void; label: string }
}) {
  return (
    <li
      className={`flex items-start hover:bg-brand-50/50 ${select?.checked ? 'bg-brand-50/70' : ''}`}
    >
      {select && (
        // At the top like the tables and cards, level with the first line; a row that wraps
        // on a phone keeps it there.
        <div className="shrink-0 pt-1 pl-3">
          <SelectBox {...select} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <Link
          to={projectPath(code, `runs/${r.run_id}/cases/${r.run_case_id}`)}
          className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4"
        >
          <span className="shrink-0 sm:w-36">
            <ExecutionStatusBadge status={r.result_status} />
          </span>
          <ResultFacts result={r} locale={locale} />
        </Link>
        {r.files.length > 0 && (
          // Level with the text beside the status, not under the status itself.
          <div className="px-4 pb-4 sm:pl-44">
            <EvidenceGallery projectCode={code} files={r.files} compact />
          </div>
        )}
      </div>
    </li>
  )
}
