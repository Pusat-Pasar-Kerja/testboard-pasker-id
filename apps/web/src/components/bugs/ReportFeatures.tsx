import type { ModuleDto } from '@testboard/shared'
import { useTranslation } from 'react-i18next'

const CHECKBOX = 'size-5 shrink-0 accent-brand-700'

/**
 * Which features the public report form offers (ADR 0033). The public does not know the Fase,
 * so they pick a feature by name; an Admin unticks what the public may not see yet.
 */
export function ReportFeatures({
  features,
  chosen,
  onChange,
}: {
  features: ModuleDto[]
  /** Ids of the ticked features. */
  chosen: string[]
  onChange: (ids: string[]) => void
}) {
  const { t } = useTranslation()
  const all = chosen.length === features.length
  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-semibold">{t('bugReporting.public.features')}</legend>
      <p className="text-sm text-ink-muted">{t('bugReporting.public.featuresHint')}</p>
      {features.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">{t('bugReporting.public.featuresNone')}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 border-b border-line">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                className={CHECKBOX}
                checked={all}
                ref={(element) => {
                  if (element) element.indeterminate = chosen.length > 0 && !all
                }}
                onChange={() => onChange(all ? [] : features.map((f) => f.id))}
              />
              {t('bulk.selectAll')}
            </label>
            <span aria-live="polite" className="text-sm text-ink-muted tabular-nums">
              {t('bugReporting.public.featuresCount', {
                count: chosen.length,
                total: features.length,
              })}
            </span>
          </div>
          <ul className="mt-1 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {features.map((feature) => (
              <li key={feature.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    checked={chosen.includes(feature.id)}
                    onChange={() =>
                      onChange(
                        features
                          .map((f) => f.id)
                          .filter((id) => (id === feature.id) !== chosen.includes(id)),
                      )
                    }
                  />
                  <span className="min-w-0 break-words">{feature.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </fieldset>
  )
}
