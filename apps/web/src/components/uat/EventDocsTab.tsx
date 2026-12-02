import { uatMinutesSchema, type UatMinutes, type UatMinutesInput } from '@testboard/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, FileSignature, Plus, Printer, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { CheckboxField, FormAlert, TextArea, TextField } from '../ui/Form'
import { Section } from '../ui/Section'
import { ErrorState, LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'

const PRINT_LINK =
  'inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold hover:bg-neutral-soft'

function MinutesForm({
  code,
  uatId,
  initial,
}: {
  code: string
  uatId: string
  initial: UatMinutes
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<UatMinutes>(initial)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof UatMinutes>(key: K, value: UatMinutes[K]) =>
    setForm((f) => ({ ...f, [key]: value }))
  const save = useMutation({
    mutationFn: (input: UatMinutesInput) => ds.saveUatMinutes(code, uatId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(['uat-minutes', code, uatId], data)
      toast.show(t('eventDocs.saved'))
    },
    onError: (failure) => setError(apiErrorText(t, failure)),
  })

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)
        const input = {
          ...form,
          date: form.date || null,
          signers: form.signers.filter((s) => s.name.trim()),
        }
        if (!uatMinutesSchema.safeParse(input).success) return setError(t('form.invalid'))
        save.mutate(input)
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextField
          label={t('eventDocs.number')}
          value={form.number}
          maxLength={100}
          placeholder="BA/UAT/12/2026"
          onChange={(e) => set('number', e.target.value)}
        />
        <TextField
          label={t('eventDocs.place')}
          value={form.place}
          maxLength={200}
          placeholder="Jakarta"
          onChange={(e) => set('place', e.target.value)}
        />
        <TextField
          label={t('eventDocs.date')}
          type="date"
          value={form.date ?? ''}
          hint={t('eventDocs.dateHint')}
          onChange={(e) => set('date', e.target.value || null)}
        />
      </div>
      <TextArea
        label={t('eventDocs.conclusion')}
        rows={3}
        maxLength={5000}
        value={form.conclusion}
        hint={t('eventDocs.conclusionHint')}
        onChange={(e) => set('conclusion', e.target.value)}
      />
      <TextArea
        label={t('eventDocs.notes')}
        rows={2}
        maxLength={5000}
        value={form.notes}
        onChange={(e) => set('notes', e.target.value)}
      />
      <CheckboxField
        label={t('eventDocs.letterhead')}
        hint={t('eventDocs.letterheadHint')}
        checked={form.letterhead}
        onChange={(e) => set('letterhead', e.target.checked)}
      />
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">{t('eventDocs.signers')}</legend>
        <p className="text-xs text-ink-muted">{t('eventDocs.signersHint')}</p>
        {form.signers.map((signer, index) => (
          <div key={index} className="rounded-xl border border-line p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{t('eventDocs.signerN', { n: index + 1 })}</p>
              <Button
                variant="ghost"
                icon={Trash2}
                aria-label={t('eventDocs.removeSigner', { n: index + 1 })}
                onClick={() =>
                  set(
                    'signers',
                    form.signers.filter((_, i) => i !== index),
                  )
                }
              >
                {t('eventDocs.remove')}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(['role', 'name', 'position', 'nip'] as const).map((field) => (
                <TextField
                  key={field}
                  label={t(`eventDocs.signer.${field}`)}
                  required={field === 'name'}
                  value={signer[field]}
                  maxLength={field === 'nip' ? 40 : 150}
                  onChange={(e) =>
                    set(
                      'signers',
                      form.signers.map((s, i) =>
                        i === index ? { ...s, [field]: e.target.value } : s,
                      ),
                    )
                  }
                />
              ))}
            </div>
          </div>
        ))}
        {form.signers.length < 6 && (
          <Button
            variant="secondary"
            icon={Plus}
            onClick={() =>
              set('signers', [...form.signers, { role: '', name: '', position: '', nip: '' }])
            }
          >
            {t('eventDocs.addSigner')}
          </Button>
        )}
      </fieldset>
      <FormAlert message={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" icon={Save} loading={save.isPending}>
          {t('eventDocs.save')}
        </Button>
        <Link
          to={`/cetak/berita-acara/${encodeURIComponent(code)}/${uatId}`}
          target="_blank"
          className={PRINT_LINK}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('eventDocs.printMinutes')}
        </Link>
      </div>
    </form>
  )
}

/**
 * "Dokumen acara" (ADR 0024): the Berita Acara (fields typed by the Admin, figures counted
 * from the UAT) and the attendance list, both ready to print.
 */
export function EventDocsTab({ code, uatId }: { code: string; uatId: string }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const minutes = useQuery({
    queryKey: ['uat-minutes', code, uatId],
    queryFn: () => ds.getUatMinutes(code, uatId),
  })
  return (
    <div className="space-y-6">
      <Section
        title={
          <span className="flex items-center gap-2">
            <FileSignature aria-hidden="true" className="size-5 text-brand-700" />
            {t('eventDocs.minutesTitle')}
          </span>
        }
        description={t('eventDocs.minutesIntro')}
      >
        {minutes.isPending ? (
          <LoadingState rows={4} />
        ) : minutes.isError ? (
          <ErrorState error={minutes.error} onRetry={() => void minutes.refetch()} />
        ) : (
          <MinutesForm code={code} uatId={uatId} initial={minutes.data.minutes} />
        )}
      </Section>
      <Section
        title={
          <span className="flex items-center gap-2">
            <ClipboardList aria-hidden="true" className="size-5 text-brand-700" />
            {t('eventDocs.attendanceTitle')}
          </span>
        }
        description={t('eventDocs.attendanceIntro')}
      >
        <Link
          to={`/cetak/daftar-hadir/${encodeURIComponent(code)}/${uatId}`}
          target="_blank"
          className={PRINT_LINK}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('eventDocs.printAttendance')}
        </Link>
      </Section>
    </div>
  )
}
