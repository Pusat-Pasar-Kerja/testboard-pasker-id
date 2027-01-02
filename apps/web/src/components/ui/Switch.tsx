/**
 * An on/off switch: a real checkbox underneath, so the keyboard and screen readers work as usual.
 * Put it in a `relative` label with its text; the hidden checkbox stays inside that label.
 */
export function Switch({
  id,
  checked,
  disabled,
  labelledBy,
  describedBy,
  onChange,
}: {
  id?: string
  checked: boolean
  disabled?: boolean
  /** The id of its name, when the label holds more than the name alone. */
  labelledBy?: string
  /** The id of a text that says more, e.g. why the switch is off for now. */
  describedBy?: string
  onChange: (checked: boolean) => void
}) {
  return (
    <>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative inline-flex h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-brand-700 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-300 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5 motion-reduce:transition-none motion-reduce:after:transition-none"
      />
    </>
  )
}
