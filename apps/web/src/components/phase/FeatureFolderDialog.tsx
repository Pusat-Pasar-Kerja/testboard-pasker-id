import { latestDevRow, type DevFeatureDto, type PhaseDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookmarkPlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDevFeatures } from '../../hooks/development-queries'
import { useCan } from '../../hooks/permissions'
import { invalidateStructure } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { DevFeatureFormDialog } from '../development/DevFeatureFormDialog'
import { Button } from '../ui/Button'
import { CheckboxField, FormAlert } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'
import { DOT } from '../../lib/format'

/**
 * "Tambah Fitur" in a Fase (ADR 0019, ADR 0030): one or more Fitur already recorded in
 * Pengembangan, the first parent. A Fitur that is not recorded yet is recorded first, from here
 * too; the folder can stay empty until scenarios are written or imported into it.
 */
export function FeatureFolderDialog({
  code,
  phase,
  onClose,
}: {
  code: string
  phase: PhaseDto & { id: string }
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const can = useCan(code)
  const features = useDevFeatures(code)
  const [chosen, setChosen] = useState<string[]>([])
  const [recording, setRecording] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const inPhase = new Set(phase.features.map((f) => f.module.id))
  const available = (features.data ?? [])
    .filter((f) => !inPhase.has(f.module.id))
    .sort((a, b) =>
      a.module.name.localeCompare(b.module.name, 'id', { numeric: true, sensitivity: 'base' }),
    )
  const phaseName = phase.title ?? ''

  const add = useMutation({
    mutationFn: () => ds.addPhaseFeature(code, phase.id, { module_ids: chosen }),
    onSuccess: async () => {
      await invalidateStructure(queryClient, code)
      toast.show(t('phases.featureAdded', { phase: phaseName, count: chosen.length }))
      onClose()
    },
    onError: (error) => setFormError(apiErrorText(t, error)),
  })

  const toggle = (id: string) =>
    setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  const submit = () => {
    setFormError(null)
    if (chosen.length === 0) {
      setFormError(t('phases.chooseAtLeastOne'))
      return
    }
    add.mutate()
  }

  const hintOf = (feature: DevFeatureDto) => {
    const row = latestDevRow(feature)
    const code = feature.module.module_code
    // A Fitur made from a workbook row carries that row's ID as its code: shown once.
    const rowCode = row && row.code.toUpperCase() !== code.toUpperCase() ? row.code : null
    return [code, rowCode, row?.phase_label?.trim()].filter(Boolean).join(DOT)
  }

  if (recording && features.data) {
    return (
      <DevFeatureFormDialog
        code={code}
        features={features.data}
        title={t('phases.recordFeatureTitle')}
        intro={t('phases.recordFeatureIntro', { phase: phaseName })}
        onClose={() => setRecording(false)}
        onSaved={(feature) => {
          setChosen((list) => [...list, feature.module.id])
          setRecording(false)
        }}
      />
    )
  }

  return (
    <FormDialog
      open
      title={t('phases.addFeatureTitle', { phase: phaseName })}
      description={t('phases.addFeatureIntro')}
      submitLabel={
        chosen.length > 0
          ? t('phases.addFeatureCount', { count: chosen.length })
          : t('phases.addFeature')
      }
      busy={add.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      {features.isPending && <LoadingState rows={3} />}
      {features.isError && <FormAlert message={apiErrorText(t, features.error)} />}
      {features.isSuccess && available.length === 0 && (
        <p className="rounded-lg border border-line bg-canvas p-3 text-sm text-ink-muted">
          {features.data.length === 0 ? t('phases.noRecordedFeature') : t('phases.allFeaturesIn')}
        </p>
      )}
      {available.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t('phases.chooseFeatures')}</legend>
          <ul className="space-y-3 rounded-lg border border-line p-3">
            {available.map((feature) => (
              <li key={feature.module.id}>
                <CheckboxField
                  label={feature.module.name}
                  hint={hintOf(feature)}
                  checked={chosen.includes(feature.module.id)}
                  onChange={() => toggle(feature.module.id)}
                />
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {can('module.manage') && features.data && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button variant="secondary" icon={BookmarkPlus} onClick={() => setRecording(true)}>
            {t('phases.recordFeature')}
          </Button>
          <p className="text-xs text-ink-muted">{t('phases.recordFeatureHint')}</p>
        </div>
      )}
      <FormAlert message={formError} />
    </FormDialog>
  )
}
