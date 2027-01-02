import {
  PUBLIC_REPORT_FILES,
  publicBugReportSchema,
  type PublicBugReportingDto,
  type PublicBugReportInput,
} from '@testboard/shared'
import { useMutation } from '@tanstack/react-query'
import { CircleCheckBig, Send } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { apiErrorText } from '../../lib/api-errors'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { CheckboxField, FormAlert, SelectField, TextArea, TextField } from '../ui/Form'
import { PhotoPicker } from '../workshop/PhotoPicker'
import { usePhotoUploads, type PhotoTransport } from '../workshop/use-photo-uploads'

/** "Tidak Tahu / Lainnya": a choice of its own, so nobody has to guess. */
const UNKNOWN_PART = 'unknown'

const EMPTY = {
  title: '',
  description: '',
  module_id: '',
  feature: '',
  reporter_name: '',
  contact: '',
  website: '',
}

/**
 * "Laporkan masalah" for the public (after go-live, ADR 0019). Name and contact are
 * optional and never shown publicly; an Admin reviews every report before it appears. The
 * reporter agrees to the privacy policy before sending; the hidden "website" field catches
 * robots. The form never asks for the Fase: people pick one of the features an Admin ticked,
 * or "Tidak Tahu / Lainnya", and may name the page in their own words (ADR 0033). At least one
 * photo or document goes with every report (owner's choice, 2 Dec 2026); the files are sent
 * first and each comes back with a proof that ties it to this form.
 */
export function PublicReportForm({
  projectCode,
  features,
}: {
  projectCode: string
  features: PublicBugReportingDto['report_features']
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const [form, setForm] = useState(EMPTY)
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<
    Partial<Record<keyof typeof EMPTY | 'consent' | 'files', string>>
  >({})
  const [alert, setAlert] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const transport = useMemo<PhotoTransport>(
    () => ({
      upload: async (file) => {
        const result = await ds.uploadPublicReportFile(projectCode, file)
        const uploaded = result.files[0]
        if (uploaded) {
          return {
            id: uploaded.file_id,
            processing_status: uploaded.processing_status,
            claim: uploaded.claim,
          }
        }
        return { rejected: result.rejected[0]?.failure_reason ?? 'PROCESSING_ERROR' }
      },
      status: (id, claim) => ds.getPublicReportFileStatus(projectCode, id, claim ?? ''),
    }),
    [ds, projectCode],
  )
  const uploads = usePhotoUploads(transport, PUBLIC_REPORT_FILES)
  const send = useMutation({
    mutationFn: (input: PublicBugReportInput) => ds.sendPublicBugReport(projectCode, input),
    onSuccess: () => {
      setForm(EMPTY)
      setConsent(false)
      uploads.clear()
      setSent(true)
    },
    onError: (error) => {
      // The files' proofs no longer hold (the server restarted): send the files again.
      if (error instanceof ApiClientError && error.status === 422 && error.fieldErrors().files) {
        uploads.clear()
        setErrors((e) => ({ ...e, files: t('evidence.required') }))
      }
      setAlert(
        error instanceof ApiClientError && error.status === 429
          ? t('public.report.tooMany')
          : apiErrorText(t, error),
      )
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setAlert(null)
    if (uploads.busy) {
      setAlert(t('evidence.waitUploads'))
      return
    }
    const input = {
      title: form.title.trim(),
      description: form.description.trim(),
      module_id: form.module_id === UNKNOWN_PART ? null : form.module_id || null,
      feature: form.feature.trim() || null,
      reporter_name: form.reporter_name.trim() || null,
      contact: form.contact.trim() || null,
      consent,
      files: uploads.claimed(),
    }
    const parsed = publicBugReportSchema.safeParse(input)
    const noPart = features.length > 0 && !form.module_id
    if (!parsed.success || noPart) {
      const next: typeof errors = {}
      if (noPart) next.module_id = t('public.report.partRequired')
      for (const issue of parsed.success ? [] : parsed.error.issues) {
        const key = String(issue.path[0] ?? '') as keyof typeof errors
        next[key] =
          key === 'title'
            ? t('public.report.titleHint')
            : key === 'description'
              ? t('public.report.descriptionHint')
              : key === 'consent'
                ? t('public.report.consentRequired')
                : key === 'files'
                  ? t('evidence.required')
                  : t('form.invalid')
      }
      setErrors(next)
      setAlert(t('form.invalid'))
      return
    }
    send.mutate({ ...input, consent: true, website: form.website })
  }

  if (sent) {
    return (
      <div role="status" className="rounded-2xl border-2 border-success/40 bg-success-soft p-6">
        <p className="flex items-center gap-2 text-xl font-semibold text-success">
          <CircleCheckBig aria-hidden="true" className="size-6" />
          {t('public.report.thanks')}
        </p>
        <p className="mt-2 text-ink">{t('public.report.thanksBody')}</p>
        <Button variant="secondary" className="mt-4" onClick={() => setSent(false)}>
          {t('public.report.another')}
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField
        label={t('public.report.title')}
        required
        value={form.title}
        maxLength={200}
        placeholder={t('public.report.titlePlaceholder')}
        onChange={(e) => set('title')(e.target.value)}
        error={errors.title}
      />
      <TextArea
        label={t('public.report.description')}
        required
        rows={5}
        maxLength={5000}
        value={form.description}
        hint={t('public.report.descriptionHint')}
        onChange={(e) => set('description')(e.target.value)}
        error={errors.description}
      />
      {features.length > 0 && (
        <SelectField
          label={t('public.report.part')}
          required
          value={form.module_id}
          options={[
            { value: '', label: t('public.report.partChoose') },
            ...features.map((feature) => ({ value: feature.id, label: feature.name })),
            { value: UNKNOWN_PART, label: t('public.report.partUnknown') },
          ]}
          onChange={(e) => set('module_id')(e.target.value)}
          error={errors.module_id}
        />
      )}
      <TextField
        label={t('public.report.feature')}
        value={form.feature}
        maxLength={200}
        placeholder={t('public.report.featurePlaceholder')}
        hint={t('public.report.featureHint')}
        onChange={(e) => set('feature')(e.target.value)}
        error={errors.feature}
      />
      <PhotoPicker uploads={uploads} required compact error={errors.files} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label={t('public.report.name')}
          value={form.reporter_name}
          maxLength={100}
          autoComplete="name"
          onChange={(e) => set('reporter_name')(e.target.value)}
          error={errors.reporter_name}
        />
        <TextField
          label={t('public.report.contact')}
          value={form.contact}
          maxLength={200}
          autoComplete="email"
          hint={t('public.report.contactHint')}
          onChange={(e) => set('contact')(e.target.value)}
          error={errors.contact}
        />
      </div>
      {/* Robots fill every field; people never see this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => set('website')(e.target.value)}
          />
        </label>
      </div>
      <CheckboxField
        label={t('public.report.consent')}
        checked={consent}
        onChange={(e) => {
          setConsent(e.target.checked)
          setErrors((x) => ({ ...x, consent: undefined }))
        }}
        error={errors.consent}
        hint={
          <>
            {t('public.report.privacy')}{' '}
            <Link
              to="/privasi"
              target="_blank"
              className="font-semibold text-brand-700 underline hover:text-brand-800"
            >
              {t('public.report.privacyLink')}
            </Link>
          </>
        }
      />
      <FormAlert message={alert} />
      <Button type="submit" icon={Send} loading={send.isPending}>
        {t('public.report.send')}
      </Button>
    </form>
  )
}
