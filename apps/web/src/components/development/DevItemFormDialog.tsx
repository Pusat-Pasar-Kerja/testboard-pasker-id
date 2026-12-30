import {
  DEV_PRIORITIES,
  DEV_STAGES,
  DEV_STATUSES,
  devItemCode,
  nextDevCode,
  parseDevDate,
  parseDevPercent,
  type DevItemDto,
  type DevPriority,
  type DevStage,
  type DevStatus,
} from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { apiErrorText } from '../../lib/api-errors'
import { todayInJakarta } from '../../lib/development'
import { toLocale } from '../../lib/format'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { FormAlert, SelectField, TextArea, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { useToast } from '../ui/toast-context'

type Percent = 'progress_pct' | 'dev_pct' | 'qa_pct' | 'uat_pct'
const PERCENTS: { key: Percent; label: 'progress' | 'dev' | 'qa' | 'uat' }[] = [
  { key: 'progress_pct', label: 'progress' },
  { key: 'dev_pct', label: 'dev' },
  { key: 'qa_pct', label: 'qa' },
  { key: 'uat_pct', label: 'uat' },
]

interface FormState {
  code: string
  phase_label: string
  title: string
  release_label: string
  product_owner: string
  priority: DevPriority | ''
  stage: DevStage
  status: DevStatus
  progress_pct: string
  dev_pct: string
  qa_pct: string
  uat_pct: string
  target_text: string
  follow_up: string
  last_update_on: string
}

type Errors = Partial<Record<keyof FormState, string>>

/**
 * "Tambah Modul" and "Ubah" in Pengembangan (ADR 0029): the columns of the progress workbook.
 * The features a row heads are chosen on its own page ("Atur Fitur").
 */
export function DevItemFormDialog({
  code,
  item,
  items,
  initialPhase,
  onClose,
  onSaved,
}: {
  code: string
  /** The row being edited; a new row when absent. */
  item?: DevItemDto
  /** Every row of the project: the next free ID and the Phase suggestions. */
  items: readonly DevItemDto[]
  /** A new row starts in the Phase the list shows. */
  initialPhase?: string | null
  onClose: () => void
  /** Called instead of onClose after a save. */
  onSaved?: (saved: DevItemDto) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const phaseListId = useId()
  const percentText = (value: number | null) =>
    value === null ? '' : new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID').format(value)
  const [form, setForm] = useState<FormState>(() => ({
    code: item?.code ?? nextDevCode(items.map((i) => i.code)),
    phase_label: item ? (item.phase_label ?? '') : (initialPhase ?? ''),
    title: item?.title ?? '',
    release_label: item?.release_label ?? '',
    product_owner: item?.product_owner ?? '',
    priority: item?.priority ?? '',
    stage: item?.stage ?? 'BACKLOG',
    status: item?.status ?? 'TODO',
    progress_pct: percentText(item?.progress_pct ?? null),
    dev_pct: percentText(item?.dev_pct ?? null),
    qa_pct: percentText(item?.qa_pct ?? null),
    uat_pct: percentText(item?.uat_pct ?? null),
    target_text: item?.target_text ?? '',
    follow_up: item?.follow_up ?? '',
    // Every save is an update: the date starts at today and can be changed.
    last_update_on: todayInJakarta(),
  }))
  const [errors, setErrors] = useState<Errors>({})
  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }
  const phases = [
    ...new Set(items.map((i) => i.phase_label?.trim()).filter((p): p is string => Boolean(p))),
  ]

  const body = () => {
    const percent = (key: Percent) => {
      const value = parseDevPercent(form[key])
      return value === 'INVALID' ? null : value
    }
    return {
      code: form.code.trim(),
      phase_label: form.phase_label,
      title: form.title.trim(),
      release_label: form.release_label,
      product_owner: form.product_owner,
      priority: form.priority || null,
      stage: form.stage,
      status: form.status,
      progress_pct: percent('progress_pct'),
      dev_pct: percent('dev_pct'),
      qa_pct: percent('qa_pct'),
      uat_pct: percent('uat_pct'),
      target_text: form.target_text,
      follow_up: form.follow_up,
      last_update_on: form.last_update_on || null,
    }
  }

  const save = useMutation({
    mutationFn: () =>
      item ? ds.updateDevItem(code, item.id, body()) : ds.createDevItem(code, body()),
    onSuccess: async (saved) => {
      await invalidateDevelopment(queryClient, code)
      toast.show(
        t(item ? 'development.form.saved' : 'development.form.created', { code: saved.code }),
      )
      // A new row opens its own page; that navigation also closes the dialog.
      if (onSaved) onSaved(saved)
      else onClose()
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409) {
        setErrors({ code: t('form.alreadyUsed') })
      }
    },
  })

  const submit = () => {
    const next: Errors = {}
    if (!devItemCode(form.code)) next.code = t('form.invalid')
    if (!form.title.trim()) next.title = t('form.required')
    for (const { key } of PERCENTS) {
      if (parseDevPercent(form[key]) === 'INVALID') next[key] = t('development.field.percentHint')
    }
    if (form.last_update_on && !parseDevDate(form.last_update_on)) {
      next.last_update_on = t('form.invalid')
    }
    setErrors(next)
    if (Object.values(next).every((v) => !v)) save.mutate()
  }

  return (
    <FormDialog
      open
      wide
      title={
        item ? t('development.form.editTitle', { code: item.code }) : t('development.form.newTitle')
      }
      description={t('development.form.intro')}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label={t('development.field.code')}
          required
          value={form.code}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          hint={t('development.field.codeHint')}
          onChange={(e) => set('code')(e.target.value.toUpperCase())}
          error={errors.code}
        />
        <TextField
          label={t('development.field.phase')}
          value={form.phase_label}
          maxLength={60}
          list={phaseListId}
          autoComplete="off"
          hint={t('development.field.phaseHint')}
          onChange={(e) => set('phase_label')(e.target.value)}
        />
        <datalist id={phaseListId}>
          {phases.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <TextField
          className="sm:col-span-2"
          label={t('development.field.title')}
          required
          value={form.title}
          maxLength={255}
          onChange={(e) => set('title')(e.target.value)}
          error={errors.title}
        />
        <TextField
          label={t('development.field.release')}
          value={form.release_label}
          maxLength={100}
          onChange={(e) => set('release_label')(e.target.value)}
        />
        <TextField
          label={t('development.field.owner')}
          value={form.product_owner}
          maxLength={150}
          onChange={(e) => set('product_owner')(e.target.value)}
        />
        <SelectField
          label={t('development.field.priority')}
          value={form.priority}
          onChange={(e) => set('priority')(e.target.value)}
          options={[
            { value: '', label: t('development.field.noPriority') },
            ...DEV_PRIORITIES.map((p) => ({ value: p, label: t(`codes.devPriority.${p}`) })),
          ]}
        />
        <SelectField
          label={t('development.field.stage')}
          required
          value={form.stage}
          onChange={(e) => set('stage')(e.target.value)}
          options={DEV_STAGES.map((s) => ({ value: s, label: t(`codes.devStage.${s}`) }))}
        />
        <SelectField
          label={t('development.field.status')}
          required
          value={form.status}
          onChange={(e) => set('status')(e.target.value)}
          options={DEV_STATUSES.map((s) => ({ value: s, label: t(`codes.devStatus.${s}`) }))}
        />
        <TextField
          label={t('development.field.target')}
          value={form.target_text}
          maxLength={100}
          hint={t('development.field.targetHint')}
          onChange={(e) => set('target_text')(e.target.value)}
        />
      </div>
      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">
          {t('development.form.percentHeading')}
        </legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PERCENTS.map(({ key, label }) => (
            <TextField
              key={key}
              label={t(`development.field.${label}`)}
              value={form[key]}
              inputMode="decimal"
              maxLength={6}
              autoComplete="off"
              hint={
                key === 'qa_pct' || key === 'uat_pct'
                  ? t('development.field.autoHint')
                  : t('development.field.percentHint')
              }
              onChange={(e) => set(key)(e.target.value)}
              error={errors[key]}
            />
          ))}
        </div>
      </fieldset>
      <TextArea
        label={t('development.field.followUp')}
        value={form.follow_up}
        maxLength={500}
        rows={3}
        onChange={(e) => set('follow_up')(e.target.value)}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          type="date"
          label={t('development.field.lastUpdate')}
          value={form.last_update_on}
          hint={t('development.field.lastUpdateHint')}
          onChange={(e) => set('last_update_on')(e.target.value)}
          error={errors.last_update_on}
        />
      </div>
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
