import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export type AddMode = 'one' | 'many'
const MODES: readonly AddMode[] = ['one', 'many']

/**
 * Satu per Satu / Banyak Sekaligus above an Add form (ADR 0032): the same two tabs on every
 * list, with the form or the paste-and-preview panel as their panel. They lock while rows are
 * being checked or added, so switching halfway never loses anything.
 */
export function ManyTabs({
  mode,
  onChange,
  disabled = false,
  label,
  className = '',
  panelClassName,
  children,
}: {
  mode: AddMode
  onChange: (mode: AddMode) => void
  disabled?: boolean
  /** What is added, for screen readers (usually the form's title). */
  label?: string
  className?: string
  /** The panel's own layout, such as the page's spacing between its steps. */
  panelClassName?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const baseId = useId()
  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className={`flex w-fit rounded-lg border border-line p-1 ${className}`}
      >
        {MODES.map((tab) => (
          <button
            key={tab}
            id={`${baseId}-${tab}`}
            type="button"
            role="tab"
            aria-selected={mode === tab}
            aria-controls={`${baseId}-panel`}
            disabled={disabled}
            onClick={() => onChange(tab)}
            className={`min-h-10 rounded-md px-4 text-sm font-semibold ${
              mode === tab ? 'bg-brand-700 text-white' : 'text-ink-muted hover:bg-neutral-soft'
            }`}
          >
            {tab === 'one' ? t('bulkAdd.tabOne') : t('bulkAdd.tabMany')}
          </button>
        ))}
      </div>
      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-${mode}`}
        className={panelClassName}
      >
        {children}
      </div>
    </>
  )
}
