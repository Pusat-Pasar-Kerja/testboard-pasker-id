import { codeSchema, type ModuleRef } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { FormAlert, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { useToast } from '../ui/toast-context'

/**
 * "Ubah Fitur" on the feature's own page (ADR 0028): its code and name, which apply in every
 * Fase. Scenarios already written keep their code (UAT-LPL-001); new ones use the new code.
 */
export function FeatureFormDialog({
  code,
  feature,
  onClose,
}: {
  code: string
  feature: ModuleRef
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [moduleCode, setModuleCode] = useState(feature.module_code)
  const [name, setName] = useState(feature.name)
  const [errors, setErrors] = useState<{ module_code?: string; name?: string }>({})

  const save = useMutation({
    mutationFn: () =>
      ds.updateModule(code, feature.id, { module_code: moduleCode.trim(), name: name.trim() }),
    onSuccess: async (saved) => {
      // Scenarios, problems, filters and reports all show the feature.
      await queryClient.invalidateQueries()
      toast.show(t('removal.feature.saved', { name: saved.name }))
      onClose()
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409) {
        const named = error.details.find((d) => d.field === 'name')
        const takenBy = named?.message.match(/^Already recorded as (.+)$/)?.[1]
        setErrors(
          named
            ? {
                name: takenBy
                  ? t('development.featureForm.nameTakenBy', { code: takenBy })
                  : t('development.featureForm.nameTaken'),
              }
            : { module_code: t('form.alreadyUsed') },
        )
      }
    },
  })

  const submit = () => {
    const next: typeof errors = {}
    if (!moduleCode.trim()) next.module_code = t('form.required')
    else if (!codeSchema(40).safeParse(moduleCode.trim()).success)
      next.module_code = t('development.featureForm.codeInvalid')
    if (!name.trim()) next.name = t('form.required')
    setErrors(next)
    if (!next.module_code && !next.name) save.mutate()
  }

  return (
    <FormDialog
      open
      title={t('removal.feature.editTitle', { name: feature.name })}
      description={t('removal.feature.editIntro')}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      <TextField
        label={t('phases.featureName')}
        required
        value={name}
        maxLength={200}
        onChange={(e) => {
          setName(e.target.value)
          setErrors((x) => ({ ...x, name: undefined }))
        }}
        error={errors.name}
      />
      <TextField
        label={t('phases.featureCode')}
        required
        value={moduleCode}
        maxLength={40}
        autoComplete="off"
        hint={t('phases.featureCodeHint')}
        onChange={(e) => {
          setModuleCode(e.target.value.toUpperCase())
          setErrors((x) => ({ ...x, module_code: undefined }))
        }}
        error={errors.module_code}
      />
      <FormAlert
        message={
          save.isError && !(save.error instanceof ApiClientError && save.error.status === 409)
            ? apiErrorText(t, save.error)
            : null
        }
      />
    </FormDialog>
  )
}
