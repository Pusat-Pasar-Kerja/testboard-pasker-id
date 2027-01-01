import type { RowSelection } from './ResponsiveTable'

const CHECKBOX = 'size-4.5 rounded border-line-strong accent-brand-700'

/** The checkbox beside a card or list item (ADR 0032), with a 44 px target like the tables. */
export function SelectBox({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <label className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface hover:border-brand-300">
      <input
        type="checkbox"
        className={CHECKBOX}
        aria-label={label}
        checked={checked}
        onChange={onChange}
      />
    </label>
  )
}

/** "Pilih Semua" above a card list, for the rows it shows. */
export function SelectAllRow<T>({ selection }: { selection: RowSelection<T> }) {
  return (
    <label className="mb-2 inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-semibold text-ink-muted hover:bg-neutral-soft">
      <input
        type="checkbox"
        className={CHECKBOX}
        checked={selection.allSelected}
        ref={(element) => {
          if (element) element.indeterminate = selection.someSelected && !selection.allSelected
        }}
        onChange={selection.onToggleAll}
      />
      {selection.allLabel}
    </label>
  )
}
