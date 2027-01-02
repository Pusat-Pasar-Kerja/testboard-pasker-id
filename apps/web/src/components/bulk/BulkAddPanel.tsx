import {
  BULK_CREATE_COLUMNS,
  BULK_CREATE_MAX,
  buildXlsx,
  XLSX_MIME,
  type BulkCreateList,
  type BulkCreateResult,
} from '@testboard/shared'
import { Download, FileUp, ListChecks, Plus } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { saveFile } from '../../lib/download'
import { readPasted, readSheetFile, rowsFor, type ReadRows } from '../../lib/read-sheet'
import { Button } from '../ui/Button'
import { DialogBody, DialogFoot } from '../ui/DialogFrame'

const KNOWN_ROW_REASONS = [
  'REQUIRED',
  'INVALID_STATUS',
  'INVALID_DATE',
  'END_BEFORE_START',
  'DUPLICATE',
  'EXISTS',
  'UNKNOWN_PHASE',
  'UNKNOWN_FEATURE',
  'NO_FEATURES',
  'NO_ACCOUNT',
  'NOT_A_PERSON',
  'FORBIDDEN',
  'NOT_FOUND',
  'VALIDATION_ERROR',
] as const

/**
 * The "Banyak Sekaligus" tab of an Add dialog (ADR 0032): rows pasted from a spreadsheet or
 * read from the template, checked by the server first (every row with its result), then added
 * in one go. Rows the check refused are skipped again, so nothing half-valid is added.
 */
export function BulkAddPanel({
  list,
  run,
  onDone,
  onCancel,
  onBusy,
  inDialog = false,
}: {
  list: BulkCreateList
  run: (rows: Record<string, string>[], dryRun: boolean) => Promise<BulkCreateResult>
  onDone: (result: BulkCreateResult) => void
  onCancel: () => void
  onBusy?: (busy: boolean) => void
  /** Inside a pop-up: the rows scroll with the dialog and its buttons stay in view. */
  inDialog?: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language.startsWith('en') ? 'en' : 'id'
  const textId = useId()
  const hintId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [read, setRead] = useState<ReadRows | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<BulkCreateResult | null>(null)
  const [busy, setBusyState] = useState<'check' | 'add' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const columns = BULK_CREATE_COLUMNS[list]
  const columnName = (key: string | undefined) =>
    columns.find((column) => column.key === key)?.header[locale] ?? key ?? ''
  const setBusy = (value: 'check' | 'add' | null) => {
    setBusyState(value)
    onBusy?.(value !== null)
  }

  const take = (rows: ReadRows | null) => {
    setRead(rows)
    setPreview(null)
    setError(null)
  }

  const reason = (code: string | undefined, field: string | undefined) =>
    code && (KNOWN_ROW_REASONS as readonly string[]).includes(code)
      ? t(`bulkAdd.reasons.${code as (typeof KNOWN_ROW_REASONS)[number]}`, {
          field: columnName(field),
        })
      : (code ?? '')

  const downloadTemplate = () => {
    const noun = t(`bulk.nouns.${list}`, { count: 2 })
    const yes = t('bulkAdd.yes')
    const no = t('bulkAdd.no')
    const bytes = buildXlsx([
      { name: noun, header: columns.map((column) => column.header[locale]), rows: [] },
      {
        name: t('bulkAdd.sheetInstructions'),
        header: [
          t('bulkAdd.colColumn'),
          t('bulkAdd.colRequired'),
          t('bulkAdd.colExample'),
          t('bulkAdd.colHint'),
        ],
        rows: columns.map((column) => [
          column.header[locale],
          column.required ? yes : no,
          column.example,
          column.hint[locale],
        ]),
      },
    ])
    saveFile(new Blob([bytes], { type: XLSX_MIME }), `${t('bulkAdd.template')} ${noun}.xlsx`)
  }

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setText('')
    setFileName(file.name)
    try {
      take(rowsFor(list, await readSheetFile(file)))
    } catch {
      take(null)
      setError(t('bulkAdd.fileError'))
    }
  }

  const check = async () => {
    if (!read || read.rows.length === 0) return
    setBusy('check')
    setError(null)
    try {
      setPreview(await run(read.rows, true))
    } catch (failure) {
      setError(apiErrorText(t, failure))
    } finally {
      setBusy(null)
    }
  }

  const add = async () => {
    if (!read) return
    setBusy('add')
    setError(null)
    try {
      onDone(await run(read.rows, false))
    } catch (failure) {
      setError(apiErrorText(t, failure))
      setPreview(null)
    } finally {
      setBusy(null)
    }
  }

  const readyCount = preview?.rows.filter((row) => row.outcome === 'CREATED').length ?? 0
  const skippedCount = (preview?.rows.length ?? 0) - readyCount
  const columnsText = columns
    .map((column) =>
      column.required
        ? `${column.header[locale]} (${t('bulkAdd.requiredMark')})`
        : column.header[locale],
    )
    .join(', ')

  const content = (
    <>
      <p className="text-sm text-ink-muted">{t('bulkAdd.intro')}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon={Download} onClick={downloadTemplate}>
          {t('bulkAdd.template')}
        </Button>
        <Button
          variant="secondary"
          icon={FileUp}
          disabled={busy !== null}
          onClick={() => fileInput.current?.click()}
        >
          {t('bulkAdd.upload')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            void pickFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <div>
        <label htmlFor={textId} className="text-sm font-semibold">
          {t('bulkAdd.pasteLabel')}
        </label>
        <textarea
          id={textId}
          aria-describedby={hintId}
          rows={5}
          value={text}
          disabled={busy !== null}
          placeholder={t('bulkAdd.pastePlaceholder')}
          onChange={(event) => {
            setText(event.target.value)
            setFileName(null)
            take(event.target.value.trim() ? rowsFor(list, readPasted(event.target.value)) : null)
          }}
          className="mt-1 block w-full rounded-lg border border-line-strong bg-surface px-3 py-2 font-mono text-sm"
        />
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {t('bulkAdd.columnsHint', { columns: columnsText })}
        </p>
      </div>
      {read && (
        <div className="space-y-1 text-sm" aria-live="polite">
          <p>
            {fileName && <span className="font-semibold">{fileName}: </span>}
            {t('bulkAdd.read', { count: read.rows.length })}
          </p>
          {read.leftOut > 0 && (
            <p className="text-warning">
              {t('bulkAdd.leftOut', { count: read.leftOut, max: BULK_CREATE_MAX })}
            </p>
          )}
          {read.unknownHeaders.length > 0 && (
            <p className="text-ink-muted">
              {t('bulkAdd.unknownColumns', { names: read.unknownHeaders.join(', ') })}
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {preview && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            {t('bulkAdd.summary', { ready: readyCount, skipped: skippedCount })}
          </p>
          <div
            className={`rounded-lg border border-line ${inDialog ? '' : 'max-h-72 overflow-auto'}`}
          >
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-canvas text-xs text-ink-muted">
                <tr>
                  <th scope="col" className="rounded-tl-lg px-3 py-2">
                    {t('bulkAdd.rowHeader')}
                  </th>
                  <th scope="col" className="px-3 py-2">
                    {t('bulkAdd.whatHeader')}
                  </th>
                  <th scope="col" className="rounded-tr-lg px-3 py-2">
                    {t('bulkAdd.resultHeader')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.row} className="border-t border-line align-top">
                    <td className="px-3 py-2 tabular-nums text-ink-muted">{row.row}</td>
                    <td className="px-3 py-2 wrap-anywhere">{row.label || '–'}</td>
                    <td className="px-3 py-2">
                      {row.outcome === 'CREATED' ? (
                        <span className="font-semibold text-success">{t('bulkAdd.ready')}</span>
                      ) : (
                        <span>
                          <span className="font-semibold text-warning">{t('bulkAdd.skipped')}</span>
                          : {reason(row.reason, row.field)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {readyCount === 0 && <p className="text-sm">{t('bulkAdd.nothingReady')}</p>}
        </div>
      )}
    </>
  )
  const buttons = (
    <>
      <Button variant="secondary" onClick={onCancel} disabled={busy !== null}>
        {t('actions.cancel')}
      </Button>
      {preview && readyCount > 0 ? (
        <Button icon={Plus} loading={busy === 'add'} onClick={() => void add()}>
          {t('bulkAdd.add', { count: readyCount })}
        </Button>
      ) : (
        <Button
          icon={ListChecks}
          loading={busy === 'check'}
          disabled={!read || read.rows.length === 0}
          onClick={() => void check()}
        >
          {preview ? t('bulkAdd.recheck') : t('bulkAdd.check')}
        </Button>
      )}
    </>
  )
  if (inDialog) {
    return (
      <>
        <DialogBody className="space-y-4">{content}</DialogBody>
        <DialogFoot>{buttons}</DialogFoot>
      </>
    )
  }
  return (
    <div className="mt-4 space-y-4">
      {content}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">{buttons}</div>
    </div>
  )
}
