import type { ExportFormat, ExportQueryInput, TransferKind } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDownUp,
  ChevronDown,
  FileArchive,
  FileSpreadsheet,
  FileUp,
  LoaderCircle,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCycles } from '../../hooks/queries'
import { apiErrorText } from '../../lib/api-errors'
import { saveFile } from '../../lib/download'
import { useShortBase } from '../../lib/short-link'
import { toLocale } from '../../lib/format'
import type { ExportWhat } from '../../services/data-source'
import { useDataSource } from '../../services/use-data-source'
import { SelectField, TextField } from '../ui/Form'
import { useToast } from '../ui/toast-context'
import { ImportDialog } from './ImportDialog'
import { closeDetails } from '../ui/exit'

export interface ExportItem {
  what: ExportWhat
  format: ExportFormat
  label: string
  /** One short line under the label. */
  hint?: string
  query?: Omit<ExportQueryInput, 'format' | 'locale' | 'link_base'>
}

export interface ImportItem {
  kind: TransferKind
  label: string
  /** New scenarios go to this Fase ("none" = not in a Fase); asked in the dialog when absent. */
  cycle?: string
  /** Feature code of the folder the import starts from. */
  module?: string
  /** The UAT whose people and groups are imported. */
  uat?: string
}

/** Choices of one import: where new scenarios go, where results are kept. */
function ImportChoices({
  code,
  item,
  values,
  onChange,
}: {
  code: string
  item: ImportItem
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
}) {
  const { t } = useTranslation()
  const cycles = useCycles(code)
  if (item.kind === 'scenarios' && item.cycle === undefined) {
    return (
      <SelectField
        label={t('transfer.options.phase')}
        value={values.cycle ?? 'from_file'}
        onChange={(e) => onChange({ ...values, cycle: e.target.value })}
        options={[
          { value: 'from_file', label: t('transfer.options.phaseFromFile') },
          ...(cycles.data ?? []).map((c) => ({ value: c.id, label: c.title })),
          { value: 'none', label: t('transfer.options.phaseNone') },
        ]}
      />
    )
  }
  if (item.kind === 'results') {
    const destination = values.destination ?? 'ROUTINE'
    return (
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">{t('transfer.options.destination')}</legend>
        {(['ROUTINE', 'NEW_UAT'] as const).map((value) => (
          <label key={value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="destination"
              checked={destination === value}
              onChange={() => onChange({ ...values, destination: value })}
              className="mt-0.5 size-4 accent-brand-700"
            />
            {t(value === 'ROUTINE' ? 'transfer.options.routine' : 'transfer.options.newUat')}
          </label>
        ))}
        {destination === 'NEW_UAT' && (
          <TextField
            label={t('transfer.options.uatName')}
            required
            maxLength={200}
            value={values.uat_name ?? ''}
            onChange={(e) => onChange({ ...values, uat_name: e.target.value })}
          />
        )}
      </fieldset>
    )
  }
  return null
}

/** The menu's width (w-80), to open it towards the side with room. */
const MENU_WIDTH = 320

/**
 * The side the menu opens to: from the button's left edge when it fits on screen, so a button
 * on the left never covers the side panel; else from its right edge.
 */
function menuSide(button: HTMLElement): 'left' | 'right' {
  return button.getBoundingClientRect().left + MENU_WIDTH <= window.innerWidth - 16
    ? 'left'
    : 'right'
}

/**
 * "Unduh / Impor" (ADR 0022): one menu per page. Downloads give the page's data as Excel, or a
 * ZIP with its files; imports read such a file back with a preview before anything changes.
 */
export function DataMenu({
  code,
  exports,
  imports = [],
}: {
  code: string
  exports: ExportItem[]
  imports?: ImportItem[]
}) {
  const { t, i18n } = useTranslation()
  const ds = useDataSource()
  const shortBase = useShortBase()
  const toast = useToast()
  const queryClient = useQueryClient()
  const details = useRef<HTMLDetailsElement>(null)
  const [importing, setImporting] = useState<ImportItem | null>(null)
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [side, setSide] = useState<'left' | 'right'>('left')
  const close = () => closeDetails(details.current)

  // A click anywhere else, or Escape, closes the menu.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (details.current && !details.current.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const download = useMutation({
    mutationFn: (item: ExportItem) =>
      ds.exportProjectData(code, item.what, {
        ...item.query,
        format: item.format,
        locale: toLocale(i18n.resolvedLanguage),
        link_base: shortBase,
      }),
    onSuccess: ({ blob, filename }) => {
      saveFile(blob, filename)
      toast.show(t('transfer.downloaded', { name: filename }))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  const options = (item: ImportItem): Record<string, string> => {
    if (item.kind === 'scenarios') {
      return {
        cycle: item.cycle ?? choices.cycle ?? 'from_file',
        ...(item.module ? { module: item.module } : {}),
      }
    }
    if (item.kind === 'results') {
      const destination = choices.destination ?? 'ROUTINE'
      return destination === 'NEW_UAT'
        ? { destination, uat_name: (choices.uat_name ?? '').trim() }
        : { destination }
    }
    if (item.kind === 'uat' && item.uat) return { uat: item.uat }
    return {}
  }

  return (
    <>
      <details ref={details} data-menu className="relative">
        <summary
          onClick={(event) => {
            // An open menu closes with its animation.
            if (details.current?.open) {
              event.preventDefault()
              close()
              return
            }
            setSide(menuSide(event.currentTarget))
          }}
          className="inline-flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold whitespace-nowrap text-ink hover:bg-neutral-soft [&::-webkit-details-marker]:hidden"
          aria-busy={download.isPending || undefined}
        >
          {download.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <ArrowDownUp aria-hidden="true" className="size-4" />
          )}
          {download.isPending ? t('transfer.downloading') : t('transfer.menu')}
          <ChevronDown aria-hidden="true" className="size-4 text-ink-muted" />
        </summary>
        <div
          className={`absolute z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] animate-pop-in rounded-xl border border-line bg-surface p-2 shadow-lg ${
            side === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'
          }`}
        >
          <p className="px-3 pt-1 pb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">
            {t('transfer.download')}
          </p>
          <ul className="space-y-1">
            {exports.map((item) => {
              const Icon = item.format === 'zip' ? FileArchive : FileSpreadsheet
              return (
                <li key={`${item.what}-${item.format}-${item.label}`}>
                  <button
                    type="button"
                    disabled={download.isPending}
                    onClick={() => {
                      close()
                      download.mutate(item)
                    }}
                    className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-50 disabled:opacity-60"
                  >
                    <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="block text-xs text-ink-muted">
                        {item.hint ??
                          t(item.format === 'zip' ? 'transfer.hintZip' : 'transfer.hintXlsx')}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {imports.length > 0 && (
            <>
              <p className="mt-1 border-t border-line px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">
                {t('transfer.import')}
              </p>
              <ul className="space-y-1">
                {imports.map((item) => (
                  <li key={`${item.kind}-${item.label}`}>
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        setChoices({})
                        setImporting(item)
                      }}
                      className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-50"
                    >
                      <FileUp
                        aria-hidden="true"
                        className="mt-0.5 size-5 shrink-0 text-brand-700"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{item.label}</span>
                        <span className="block text-xs text-ink-muted">
                          {t('transfer.hintImport')}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-1 border-t border-line px-3 pt-2 text-xs text-ink-muted">
            {t('transfer.personalNote')}
          </p>
        </div>
      </details>
      {importing && (
        <ImportDialog
          code={code}
          open
          title={t(`transfer.importTitle.${importing.kind}`)}
          intro={t(`transfer.importIntro.${importing.kind}`)}
          options={
            <ImportChoices code={code} item={importing} values={choices} onChange={setChoices} />
          }
          canCheck={
            importing.kind !== 'results' ||
            (choices.destination ?? 'ROUTINE') === 'ROUTINE' ||
            (choices.uat_name ?? '').trim().length >= 3
          }
          preview={(file, upload) =>
            ds.previewImport(code, importing.kind, file, options(importing), upload)
          }
          apply={(token, onProgress) =>
            ds.applyImport(code, importing.kind, token, options(importing), onProgress)
          }
          onDone={() => queryClient.invalidateQueries()}
          onClose={() => setImporting(null)}
        />
      )}
    </>
  )
}
