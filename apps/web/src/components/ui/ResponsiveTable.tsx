import type { MouseEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { SelectAllRow } from './SelectBox'
import { SoftBreaks } from './SoftBreaks'

/** Optional row selection for bulk actions (a checkbox column / a checkbox beside each card). */
export interface RowSelection<T> {
  isSelected: (row: T) => boolean
  onToggle: (row: T) => void
  onToggleAll: () => void
  allSelected: boolean
  someSelected: boolean
  rowLabel: (row: T) => string
  allLabel: string
}

const CHECKBOX = 'size-4.5 rounded border-line-strong accent-brand-700'

/**
 * The row's own controls keep their click; anywhere else on the row opens it. The selection
 * cell is left out too, so a click that just misses its checkbox stays on the page.
 */
const ROW_CONTROLS = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[contenteditable="true"]',
  '[data-row-select]',
].join(', ')

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  /**
   * Hide when the list is narrower than this (lg = 56rem, xl = 64rem, 2xl = 72rem of the
   * list's own width, not the screen's); the cards always show `cardFields`.
   */
  hideBelow?: 'lg' | 'xl' | '2xl'
  className?: string
}

/**
 * A table when the list has room, stacked cards when it does not. It measures its own width
 * (container queries), not the screen's: next to the left
 * panel a laptop leaves far less room than its screen size suggests, and a squeezed table
 * with four-line titles and cut-off columns is hard to read.
 * `rowLink` makes one cell a real link (the first, or `linkColumn`) so rows are
 * keyboard-reachable, and a click anywhere else on the row opens it too, as its card does on a
 * phone (v1.12.1).
 */
export function ResponsiveTable<T>({
  rows,
  columns,
  rowKey,
  rowLink,
  linkColumn,
  primary,
  cardFields,
  caption,
  selection,
}: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  rowLink: (row: T) => string
  /** The key of the column whose cell is the row's link; the first column when left out. */
  linkColumn?: string
  primary: (row: T) => { code?: string; title: ReactNode }
  cardFields: (row: T) => ReactNode
  caption: string
  selection?: RowSelection<T>
}) {
  const navigate = useNavigate()
  const linkKey = linkColumn ?? columns[0]?.key
  /** A plain click on the row, not on its own controls and not while selecting text to copy. */
  const openRow = (event: MouseEvent<HTMLTableRowElement>, row: T) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    // React passes clicks in a dialog opened from the row (a portal) to the row as well.
    if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return
    if (event.target.closest(ROW_CONTROLS)) return
    if (window.getSelection()?.type === 'Range') return
    void navigate(rowLink(row))
  }
  const hide = {
    lg: 'hidden @4xl:table-cell',
    xl: 'hidden @5xl:table-cell',
    '2xl': 'hidden @6xl:table-cell',
  }
  return (
    <div className="@container">
      <div className="hidden overflow-x-auto @3xl:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-ink-muted uppercase">
              {selection && (
                <th scope="col" className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    aria-label={selection.allLabel}
                    checked={selection.allSelected}
                    ref={(element) => {
                      if (element)
                        element.indeterminate = selection.someSelected && !selection.allSelected
                    }}
                    onChange={selection.onToggleAll}
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-3 py-2 font-medium ${column.hideBelow ? hide[column.hideBelow] : ''} ${column.className ?? ''}`}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={(event) => openRow(event, row)}
                className={`cursor-pointer border-b border-line last:border-0 hover:bg-brand-50/60 ${
                  selection?.isSelected(row) ? 'bg-brand-50/70' : ''
                }`}
              >
                {selection && (
                  <td data-row-select="" className="cursor-default px-3 py-2.5 align-top">
                    <input
                      type="checkbox"
                      className={CHECKBOX}
                      aria-label={selection.rowLabel(row)}
                      checked={selection.isSelected(row)}
                      onChange={() => selection.onToggle(row)}
                    />
                  </td>
                )}
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-3 py-2.5 align-top ${column.hideBelow ? hide[column.hideBelow] : ''} ${column.className ?? ''}`}
                  >
                    {column.key === linkKey ? (
                      <Link
                        to={rowLink(row)}
                        className="font-semibold text-brand-700 hover:underline"
                      >
                        {column.render(row)}
                      </Link>
                    ) : (
                      column.render(row)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* The cards have no header row, so Pilih Semua sits above them. */}
      {selection && (
        <div className="@3xl:hidden">
          <SelectAllRow selection={selection} />
        </div>
      )}
      <ul className="space-y-3 @3xl:hidden" aria-label={caption}>
        {rows.map((row) => {
          const head = primary(row)
          return (
            <li key={rowKey(row)} className="flex items-start gap-2">
              {selection && (
                <label className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface">
                  <input
                    type="checkbox"
                    className={CHECKBOX}
                    aria-label={selection.rowLabel(row)}
                    checked={selection.isSelected(row)}
                    onChange={() => selection.onToggle(row)}
                  />
                </label>
              )}
              <Link
                to={rowLink(row)}
                className="block min-w-0 flex-1 rounded-lg border border-line bg-surface p-3 hover:border-brand-200 hover:shadow-sm"
              >
                {head.code && (
                  <span className="text-xs font-semibold text-brand-700">{head.code}</span>
                )}
                <span className="mt-0.5 block text-sm font-medium break-words">
                  {typeof head.title === 'string' ? <SoftBreaks text={head.title} /> : head.title}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-2">{cardFields(row)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
