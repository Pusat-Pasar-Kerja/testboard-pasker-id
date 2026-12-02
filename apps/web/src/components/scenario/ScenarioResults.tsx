import type { TestCaseDetail } from '@testboard/shared'
import { useMutation } from '@tanstack/react-query'
import { ClipboardPen, Paperclip } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useCan } from '../../hooks/permissions'
import { projectPath } from '../../hooks/route-state'
import { apiErrorText } from '../../lib/api-errors'
import { formatDateTime, toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { ExecutionStatusBadge } from '../status/StatusBadges'
import { Button } from '../ui/Button'
import { DataMenu } from '../transfer/DataMenu'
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

/**
 * "Hasil": every attempt on the scenario, from every UAT and from "Tanpa UAT", newest first,
 * with who reported it. One place, so anyone can see whether it has been filled in.
 */
export function ScenarioResults({ code, testCase }: { code: string; testCase: TestCaseDetail }) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const can = useCan(code)
  const results = testCase.results

  if (results.length === 0) {
    return (
      <EmptyState
        description={t('pages.caseDetail.noResults')}
        action={<RecordResultButton code={code} testCase={testCase} />}
      />
    )
  }
  return (
    <div className="space-y-3">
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
      <ol className="divide-y divide-line rounded-xl border border-line bg-surface">
        {results.map((r) => (
          <li key={r.execution_id}>
            <Link
              to={projectPath(code, `runs/${r.run_id}/cases/${r.run_case_id}`)}
              className="flex flex-col gap-2 p-4 hover:bg-brand-50/50 sm:flex-row sm:items-start sm:gap-4"
            >
              <span className="shrink-0 sm:w-36">
                <ExecutionStatusBadge status={r.result_status} />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium">
                  {t('pages.caseDetail.attempt', { n: r.attempt_number })} ·{' '}
                  {r.run_kind === 'ROUTINE' ? t('pages.caseDetail.withoutUat') : r.run_name}
                </span>
                <span className="mt-0.5 block text-ink-muted">
                  {r.reporter && (
                    <>
                      {t('reporter.reportedBy', { name: r.reporter.name })}
                      {r.reporter.email && <> ({r.reporter.email})</>}
                      {' · '}
                    </>
                  )}
                  {r.tested_at ? formatDateTime(r.tested_at, locale) : t('fields.none')}
                </span>
              </span>
              {r.files > 0 && (
                <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                  <Paperclip aria-hidden="true" className="size-3.5" />
                  {t('pages.caseDetail.evidence', { count: r.files })}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>
      {results.length >= 100 && (
        <p className="text-xs text-ink-muted">{t('pages.caseDetail.resultsCapped')}</p>
      )}
    </div>
  )
}
