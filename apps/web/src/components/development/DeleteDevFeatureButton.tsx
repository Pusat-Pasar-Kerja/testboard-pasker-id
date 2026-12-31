import type { DevFeatureDto } from '@testboard/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { projectPath } from '../../hooks/route-state'
import { invalidateStructure } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { devFeatureRemoval } from '../../lib/development'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { SelectField } from '../ui/Form'
import { useToast } from '../ui/toast-context'

/**
 * "Hapus Fitur" in Pengembangan (ADR 0030): the Fitur leaves the project with its progress rows.
 * Only a Fitur that nothing uses can go; the dialog says first what goes, or what keeps it.
 */
export function DeleteDevFeatureButton({
  code,
  feature,
  features,
}: {
  code: string
  feature: DevFeatureDto
  /** Every Fitur of the project: where its problems can move. */
  features: readonly DevFeatureDto[]
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [problemsTo, setProblemsTo] = useState('')
  const state = devFeatureRemoval(feature)
  const name = feature.module.name
  const contents = useQuery({
    queryKey: ['feature-contents', code, feature.module.id, 'all'],
    queryFn: () => ds.getFeatureContents(code, feature.module.id, 'all'),
    enabled: open && state === 'free',
    staleTime: 0,
  })
  const problems = contents.data?.problems ?? 0
  const others = features
    .filter((f) => f.module.id !== feature.module.id)
    .sort((a, b) => a.module.name.localeCompare(b.module.name, 'id', { numeric: true }))
  const phases = feature.phases
    .map((p) => (p.id === null ? t('phases.unassigned') : (p.title ?? '')))
    .join(', ')

  const remove = useMutation({
    mutationFn: () => ds.deleteDevFeature(code, feature.module.id, problemsTo || null),
    onSuccess: async () => {
      setOpen(false)
      toast.show(t('development.deleteFeature.done', { name }))
      navigate(projectPath(code, 'pengembangan'), { replace: true })
      await invalidateDevelopment(queryClient, code)
      await invalidateStructure(queryClient, code)
      await queryClient.invalidateQueries({ queryKey: ['defects', code] })
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  return (
    <>
      <Button
        variant="secondary"
        icon={Trash2}
        onClick={() => {
          setProblemsTo('')
          setOpen(true)
        }}
      >
        {t('development.deleteFeature.button')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('development.deleteFeature.title', { name })}
        confirmLabel={t('development.deleteFeature.confirm')}
        busy={remove.isPending}
        confirmDisabled={state !== 'free' || !contents.data}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-3 space-y-3 text-sm text-ink-muted">
          {state === 'phase' && <p>{t('development.deleteFeature.inPhase', { phases })}</p>}
          {state === 'archive' && <p>{t('development.deleteFeature.archived')}</p>}
          {state === 'free' && !contents.data && (
            <p role="status">
              {contents.isError ? apiErrorText(t, contents.error) : t('removal.checking')}
            </p>
          )}
          {state === 'free' && contents.data && (
            <>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  {feature.rows.length > 0
                    ? t('development.deleteFeature.rows', {
                        count: feature.rows.length,
                        codes: feature.rows.map((r) => r.code).join(', '),
                      })
                    : t('development.deleteFeature.noRows')}
                </li>
                {feature.dev_public && <li>{t('development.deleteFeature.public')}</li>}
                {problems > 0 && (
                  <li>{t('development.deleteFeature.problems', { count: problems })}</li>
                )}
              </ul>
              {problems > 0 && (
                <SelectField
                  label={t('removal.feature.problemsTo')}
                  value={problemsTo}
                  onChange={(e) => setProblemsTo(e.target.value)}
                  options={[
                    { value: '', label: t('removal.feature.noFeature') },
                    ...others.map((f) => ({
                      value: f.module.id,
                      label: `${f.module.module_code} - ${f.module.name}`,
                    })),
                  ]}
                />
              )}
              <p>{t('removal.irreversible')}</p>
            </>
          )}
        </div>
      </ConfirmDialog>
    </>
  )
}
