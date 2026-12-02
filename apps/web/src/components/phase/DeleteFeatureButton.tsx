import type { ModuleRef } from '@testboard/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useModules } from '../../hooks/queries'
import { projectPath } from '../../hooks/route-state'
import { invalidateStructure } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { UNASSIGNED_PHASE } from '../../lib/uat'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { SelectField } from '../ui/Form'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus Fitur" on a feature folder (ADR 0028). It leaves this Fase, or every Fase when the
 * feature is in more than one. Untested scenarios go; tested ones are archived with their
 * results so no UAT report changes. When nothing uses the feature any more it leaves the
 * project, and its problems move to another feature or keep none.
 */
export function DeleteFeatureButton({
  code,
  feature,
  phase,
}: {
  code: string
  feature: ModuleRef
  /** The Fase of this folder (id null: "Belum Masuk Fase"). */
  phase: { id: string | null; name: string }
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const scopeName = useId()
  const [open, setOpen] = useState(false)
  const [everywhere, setEverywhere] = useState(false)
  const [problemsTo, setProblemsTo] = useState('')
  const here = phase.id ?? 'none'
  const contents = useQuery({
    queryKey: ['feature-contents', code, feature.id, here],
    queryFn: () => ds.getFeatureContents(code, feature.id, here),
    enabled: open,
    staleTime: 0,
  })
  const modules = useModules(code)
  const others = (modules.data ?? []).filter((m) => m.id !== feature.id)

  const remove = useMutation({
    mutationFn: () =>
      ds.deleteModule(code, feature.id, everywhere ? 'all' : here, problemsTo || null),
    onSuccess: async (done) => {
      setOpen(false)
      toast.show(
        done.archived_scenarios > 0
          ? t('removal.feature.doneArchived', {
              name: feature.name,
              count: done.archived_scenarios,
            })
          : t('removal.feature.done', { name: feature.name }),
      )
      navigate(projectPath(code, `fase/${phase.id ?? UNASSIGNED_PHASE}`), { replace: true })
      await invalidateStructure(queryClient, code)
      await queryClient.invalidateQueries({ queryKey: ['defects', code] })
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  const data = contents.data
  const count = data ? (everywhere ? data.everywhere : data.here) : null
  const removesFeature = data
    ? everywhere
      ? data.removes_feature.everywhere
      : data.removes_feature.here
    : false
  const elsewhere = (data?.other_phases ?? [])
    .map((p) => (p.id === null ? t('phases.unassigned') : (p.title ?? '')))
    .join(', ')

  return (
    <>
      <Button
        variant="secondary"
        icon={Trash2}
        onClick={() => {
          setEverywhere(false)
          setProblemsTo('')
          setOpen(true)
        }}
      >
        {t('removal.feature.delete')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('removal.feature.title', { name: feature.name })}
        confirmLabel={t('removal.feature.confirm')}
        busy={remove.isPending}
        confirmDisabled={!data}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-3 space-y-3 text-sm text-ink-muted">
          {!data && (
            <p role="status">
              {contents.isError ? apiErrorText(t, contents.error) : t('removal.checking')}
            </p>
          )}
          {data && data.other_phases.length > 0 && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-ink">
                {t('removal.feature.scope')}
              </legend>
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-ink">
                <input
                  type="radio"
                  name={scopeName}
                  checked={!everywhere}
                  onChange={() => setEverywhere(false)}
                  className="size-4 accent-brand-700"
                />
                {t('removal.feature.scopeHere', { phase: phase.name })}
              </label>
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-ink">
                <input
                  type="radio"
                  name={scopeName}
                  checked={everywhere}
                  onChange={() => setEverywhere(true)}
                  className="size-4 accent-brand-700"
                />
                {t('removal.feature.scopeAll')}
              </label>
              <p className="text-xs">{t('removal.feature.scopeAllHint', { phases: elsewhere })}</p>
            </fieldset>
          )}
          {count && (
            <ul className="list-disc space-y-1 pl-5">
              {count.scenarios === 0 && <li>{t('removal.feature.noScenarios')}</li>}
              {count.scenarios - count.tested > 0 && (
                <li>{t('removal.feature.untested', { count: count.scenarios - count.tested })}</li>
              )}
              {count.tested > 0 && <li>{t('removal.feature.tested', { count: count.tested })}</li>}
              {data && data.problems > 0 && !removesFeature && (
                <li>{t('removal.feature.problemsStay', { count: data.problems })}</li>
              )}
              {removesFeature && <li>{t('removal.feature.goneHint')}</li>}
            </ul>
          )}
          {data && removesFeature && data.problems > 0 && (
            <SelectField
              label={t('removal.feature.problemsTo')}
              value={problemsTo}
              onChange={(e) => setProblemsTo(e.target.value)}
              options={[
                { value: '', label: t('removal.feature.noFeature') },
                ...others.map((m) => ({ value: m.id, label: `${m.module_code} - ${m.name}` })),
              ]}
            />
          )}
          {data && <p>{t('removal.irreversible')}</p>}
        </div>
      </ConfirmDialog>
    </>
  )
}
