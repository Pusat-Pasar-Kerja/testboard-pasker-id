import { featureNameKey, type DevFeatureDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { apiErrorText } from '../../lib/api-errors'
import { suggestFeatureCode } from '../../lib/development'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { FormAlert, TextArea, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { useToast } from '../ui/toast-context'

const CODE = /^[A-Z0-9][A-Z0-9_.-]{1,39}$/

/**
 * "Tambah Fitur" (ADR 0030): Pengembangan is where every Fitur of the project is recorded. A
 * new Fitur sits in "Belum Masuk Fase" until it is added to a Fase.
 */
export function DevFeatureFormDialog({
  code,
  features,
  title,
  intro,
  onClose,
  onSaved,
}: {
  code: string
  /** Every Fitur of the project: names and codes already used. */
  features: readonly DevFeatureDto[]
  title?: string
  intro?: string
  onClose: () => void
  onSaved: (feature: DevFeatureDto) => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const taken = new Set(features.map((f) => f.module.module_code.toUpperCase()))
  const [name, setName] = useState('')
  const [moduleCode, setModuleCode] = useState('')
  const [codeTouched, setCodeTouched] = useState(false)
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<{ name?: string; module_code?: string }>({})
  const shownCode = codeTouched ? moduleCode : suggestFeatureCode(name, taken)

  const save = useMutation({
    mutationFn: () =>
      ds.recordDevFeatures(code, {
        features: [{ module_code: shownCode, name: name.trim(), description }],
      }),
    onSuccess: async ([created]) => {
      await invalidateDevelopment(queryClient, code)
      if (!created) return onClose()
      toast.show(t('development.featureForm.created', { name: created.module.name }))
      onSaved(created)
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409) {
        const fields = error.details.map((d) => d.field ?? '')
        setErrors({
          ...(fields.some((f) => f.endsWith('module_code'))
            ? { module_code: t('form.alreadyUsed') }
            : {}),
          ...(fields.some((f) => f.endsWith('name'))
            ? { name: t('development.featureForm.nameTaken') }
            : {}),
        })
      }
    },
  })

  const submit = () => {
    const next: typeof errors = {}
    const sameName = features.find((f) => featureNameKey(f.module.name) === featureNameKey(name))
    if (!name.trim()) next.name = t('form.required')
    else if (sameName) {
      next.name = t('development.featureForm.nameTakenBy', { code: sameName.module.module_code })
    }
    if (!shownCode) next.module_code = t('form.required')
    else if (!CODE.test(shownCode)) next.module_code = t('development.featureForm.codeInvalid')
    else if (taken.has(shownCode)) next.module_code = t('form.alreadyUsed')
    setErrors(next)
    if (Object.keys(next).length === 0) save.mutate()
  }

  return (
    <FormDialog
      open
      title={title ?? t('development.featureForm.title')}
      description={intro ?? t('development.featureForm.intro')}
      submitLabel={t('development.featureForm.submit')}
      busy={save.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      <TextField
        label={t('development.featureForm.name')}
        required
        value={name}
        maxLength={200}
        onChange={(e) => {
          setName(e.target.value)
          setErrors((x) => ({ ...x, name: undefined }))
        }}
        error={errors.name}
        placeholder={t('phases.featureNamePlaceholder')}
      />
      <TextField
        label={t('development.featureForm.code')}
        required
        value={shownCode}
        maxLength={40}
        onChange={(e) => {
          setCodeTouched(true)
          setModuleCode(e.target.value.toUpperCase())
          setErrors((x) => ({ ...x, module_code: undefined }))
        }}
        error={errors.module_code}
        hint={t('development.featureForm.codeHint')}
        autoCapitalize="characters"
        autoComplete="off"
      />
      <TextArea
        label={t('development.featureForm.description')}
        value={description}
        maxLength={5000}
        rows={3}
        onChange={(e) => setDescription(e.target.value)}
      />
      <FormAlert
        message={
          save.isError &&
          !(
            save.error instanceof ApiClientError &&
            save.error.status === 409 &&
            (errors.name || errors.module_code)
          )
            ? apiErrorText(t, save.error)
            : null
        }
      />
    </FormDialog>
  )
}
