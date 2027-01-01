import type { BulkDeleteResult, BulkResult } from '@testboard/shared'
import { CircleMinus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BulkBar, BulkDeleteReport, BulkReport } from '../ui/BulkBar'
import { bulkVerbOf, type BulkNoun } from './bulk-verb'
import { BulkDeleteDialog } from './BulkDeleteDialog'
import { BulkEditControl, type BulkEditField } from './BulkEditControl'

/** Hapus Sekaligus on one list: the request per step and the choices in its dialog. */
export interface BulkRemove {
  /**
   * One step of at most BULK_MAX ids; dryRun only checks. confirmCount is the number the
   * person typed (projects and accounts send it as options.confirm_count).
   */
  run: (ids: string[], dryRun: boolean, confirmCount: number) => Promise<BulkDeleteResult>
  /** Projects and accounts: the number of selected items is typed first. */
  needsCount?: boolean
  ready?: boolean
  /** The check runs again whenever this changes (the value of a choice). */
  choiceKey?: string
  /** Choices that change what happens, such as the Fase that receives the contents. */
  choices?: ReactNode
  /** Called when the dialog opens, to reset its choices. */
  onOpen?: () => void
  /** Names in the dialog's title, such as the Fase the folders leave. */
  titleValues?: Record<string, string>
}

/** Ubah Sekaligus on one list. */
export interface BulkEdit {
  fields: BulkEditField[]
  /** One step of at most BULK_MAX ids. */
  run: (ids: string[], field: string, value: string) => Promise<BulkResult>
}

type Shown = { update: BulkResult } | { remove: BulkDeleteResult }

/**
 * Everything a list needs for bulk actions (ADR 0032), the same on every list: the bar while
 * items are selected, Ubah Sekaligus, Hapus Sekaligus with its check first, and the report of
 * what happened, with the reason for every item the rules refused. Lists whose single action
 * is Keluarkan or Buang use that verb throughout.
 */
export function BulkTools({
  noun,
  ids,
  onClear,
  matching,
  edit,
  remove,
  onChanged,
  children,
}: {
  noun: BulkNoun
  ids: string[]
  onClear: () => void
  /** Everything the current filter shows (Pilih Semua Hasil Saringan). */
  matching?: { total: number; onSelect: () => void; busy?: boolean }
  /** Left out where the list has nothing to change in bulk or the role may not change it. */
  edit?: BulkEdit
  /** Left out where the role may not delete. */
  remove?: BulkRemove
  /** Refreshes what the page shows after a change. */
  onChanged: () => Promise<unknown> | void
  /** Other actions in the bar. */
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const [shown, setShown] = useState<Shown | null>(null)
  const [deleting, setDeleting] = useState(false)
  const verb = bulkVerbOf(noun)
  const finish = async (next: Shown) => {
    setShown(next)
    onClear()
    await onChanged()
  }
  return (
    <>
      {shown &&
        ('update' in shown ? (
          <BulkReport result={shown.update} onClose={() => setShown(null)} />
        ) : (
          <BulkDeleteReport result={shown.remove} verb={verb} onClose={() => setShown(null)} />
        ))}
      <BulkBar
        count={ids.length}
        onClear={onClear}
        matching={matching}
        deleteLabel={t(`bulk.verbs.${verb}.bar`)}
        deleteIcon={verb === 'remove' ? CircleMinus : Trash2}
        onDelete={
          remove
            ? () => {
                remove.onOpen?.()
                setShown(null)
                setDeleting(true)
              }
            : undefined
        }
      >
        {children}
        {edit && (
          <BulkEditControl
            ids={ids}
            fields={edit.fields}
            run={edit.run}
            onDone={(result) => void finish({ update: result })}
          />
        )}
      </BulkBar>
      {deleting && remove && (
        <BulkDeleteDialog
          noun={noun}
          ids={ids}
          run={remove.run}
          needsCount={remove.needsCount}
          ready={remove.ready}
          choiceKey={remove.choiceKey}
          titleValues={remove.titleValues}
          onClose={() => setDeleting(false)}
          onDone={(result) => {
            setDeleting(false)
            void finish({ remove: result })
          }}
        >
          {remove.choices}
        </BulkDeleteDialog>
      )}
    </>
  )
}
