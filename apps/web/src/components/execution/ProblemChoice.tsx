import { Bug } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DefectStatusBadge } from '../status/StatusBadges'
import type { ProblemChoiceState } from './use-problem-choice'

function Option({
  name,
  checked,
  onChoose,
  children,
}: {
  name: string
  checked: boolean
  onChoose: () => void
  children: ReactNode
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors duration-200 ease-soft ${
        checked ? 'border-brand-500 bg-brand-50' : 'border-line bg-surface hover:border-brand-200'
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChoose}
        className="mt-0.5 size-4 shrink-0 accent-brand-700"
      />
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  )
}

/**
 * Says that this result goes into Bug Reporting by itself (ADR 0033), and asks whether it is a
 * new problem or one of the open ones that look the same.
 */
export function ProblemChoice({ state }: { state: ProblemChoiceState }) {
  const { t } = useTranslation()
  const name = useId()
  const { candidates, sameAs, choose } = state
  return (
    <section aria-labelledby={`${name}-title`} className="rounded-xl border border-line p-3">
      <h3 id={`${name}-title`} className="flex items-center gap-2 text-sm font-semibold">
        <Bug aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
        {t('pages.execution.problem.title')}
      </h3>
      <p className="mt-1 text-xs text-ink-muted">
        {t(
          candidates.length > 0 ? 'pages.execution.problem.choose' : 'pages.execution.problem.new',
        )}
      </p>
      {candidates.length > 0 && (
        <fieldset className="mt-3 space-y-2">
          <legend className="sr-only">{t('pages.execution.problem.title')}</legend>
          <Option name={name} checked={sameAs === null} onChoose={() => choose(null)}>
            <span className="font-medium">{t('pages.execution.problem.newOption')}</span>
          </Option>
          {candidates.map((bug) => (
            <Option
              key={bug.id}
              name={name}
              checked={sameAs === bug.id}
              onChoose={() => choose(bug.id)}
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-xs font-semibold text-brand-700">
                  {t('pages.execution.problem.sameAs', { code: bug.bug_code })}
                </span>
                <DefectStatusBadge status={bug.status_code} />
              </span>
              <span className="mt-0.5 block font-medium break-words">{bug.title}</span>
              {bug.description && (
                <span className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
                  {bug.description}
                </span>
              )}
            </Option>
          ))}
        </fieldset>
      )}
    </section>
  )
}
