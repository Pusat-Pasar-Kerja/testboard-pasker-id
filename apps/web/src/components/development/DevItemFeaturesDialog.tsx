import type { DevItemDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { useModules } from '../../hooks/queries'
import { usePhaseTree } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { CheckboxField, FormAlert } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'

/**
 * "Atur Fitur" (ADR 0029): tick the features a development module heads. Features stay in
 * their Fase; only the link changes, so nothing about the scenarios or their results moves.
 */
export function DevItemFeaturesDialog({
  code,
  item,
  onClose,
}: {
  code: string
  item: DevItemDto
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const modules = useModules(code)
  const tree = usePhaseTree(code)
  const [chosen, setChosen] = useState(() => new Set(item.features.map((f) => f.module.id)))
  const [query, setQuery] = useState('')
  const searchId = useId()

  /** Where each feature has a folder, to tell features with similar names apart. */
  const phasesOf = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const phase of tree.data?.phases ?? []) {
      for (const f of phase.features) {
        map.set(f.module.id, [...(map.get(f.module.id) ?? []), phase.title ?? ''])
      }
    }
    return map
  }, [tree.data])

  const all = [...(modules.data ?? [])].sort(
    (a, b) => a.name.localeCompare(b.name, 'id') || a.module_code.localeCompare(b.module_code),
  )
  const needle = query.trim().toLocaleLowerCase('id')
  const shown = needle
    ? all.filter(
        (m) =>
          m.name.toLocaleLowerCase('id').includes(needle) ||
          m.module_code.toLocaleLowerCase('id').includes(needle),
      )
    : all

  const save = useMutation({
    mutationFn: () => ds.setDevItemFeatures(code, item.id, [...chosen]),
    onSuccess: async () => {
      await invalidateDevelopment(queryClient, code)
      toast.show(t('development.features.saved', { code: item.code }))
      onClose()
    },
  })

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <FormDialog
      open
      wide
      title={t('development.features.title', { code: item.code })}
      description={t('development.features.intro')}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={() => save.mutate()}
      onCancel={onClose}
    >
      {modules.isPending ? (
        <LoadingState rows={4} />
      ) : all.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-muted">
          {t('development.features.noneBody')}
        </p>
      ) : (
        <>
          <div>
            <label htmlFor={searchId} className="mb-1 block text-sm font-medium">
              {t('development.filters.search')}
            </label>
            {/* The list loads after the dialog opens: start in the search box, not on Batal. */}
            <input
              id={searchId}
              type="search"
              value={query}
              autoFocus
              autoComplete="off"
              placeholder={t('development.features.searchPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand-500"
            />
          </div>
          <p className="text-sm text-ink-muted" aria-live="polite">
            {t('development.features.chosen', { count: chosen.size })}
          </p>
          {shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-muted">
              {t('development.features.noMatchBody')}
            </p>
          ) : (
            <ul className="max-h-[45vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {shown.map((m) => {
                const where = phasesOf.get(m.id) ?? []
                return (
                  <li key={m.id} className="px-3 py-2.5">
                    <CheckboxField
                      label={m.name}
                      hint={`${m.module_code} · ${
                        where.length > 0 ? where.join(', ') : t('phases.unassigned')
                      }`}
                      checked={chosen.has(m.id)}
                      onChange={() => toggle(m.id)}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      <FormAlert message={save.isError ? apiErrorText(t, save.error) : null} />
    </FormDialog>
  )
}
