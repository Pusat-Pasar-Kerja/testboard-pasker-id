import {
  emailSchema,
  type PersonalDataCounts,
  type PersonalDataErased,
  type PersonalDataReport,
} from '@testboard/shared'
import { useMutation } from '@tanstack/react-query'
import { CircleCheckBig, Copy, Search, ShieldAlert, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/Dialog'
import { FormAlert, TextField } from '../components/ui/Form'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { useToast } from '../components/ui/toast-context'
import { useCurrentUser } from '../hooks/queries'
import { apiErrorText } from '../lib/api-errors'
import { useDataSource } from '../services/use-data-source'
import { NotFoundPage } from './NotFoundPage'

const COUNT_KEYS: (keyof PersonalDataCounts)[] = [
  'results',
  'table_contacts',
  'bug_contacts',
  'recovery_requests',
  'login_records',
  'activity_mentions',
]

/**
 * "Data pribadi" (ADR 0023): a Super Admin looks up one e-mail and, when its owner asks,
 * erases it. Results and problems stay as project work; the person behind them is no longer
 * recognisable. The summary can be copied to tell the owner (UU 27/2022 Pasal 45).
 */
export function AdminPrivacyPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const ds = useDataSource()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<PersonalDataReport | null>(null)
  const [erased, setErased] = useState<PersonalDataErased | null>(null)
  const [confirming, setConfirming] = useState(false)

  const search = useMutation({
    mutationFn: (value: string) => ds.searchPersonalData(value),
    onSuccess: (found) => {
      setReport(found)
      setErased(null)
    },
    onError: (failure) => setError(apiErrorText(t, failure)),
  })
  const erase = useMutation({
    mutationFn: (value: string) => ds.erasePersonalData(value),
    onSuccess: (done) => {
      setConfirming(false)
      setErased(done)
      setReport(null)
    },
    onError: (failure) => {
      setConfirming(false)
      setError(apiErrorText(t, failure))
    },
  })

  if (me.isPending) return null
  if (!me.data?.is_super_admin) return <NotFoundPage />

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const parsed = emailSchema.safeParse(email.trim())
    if (!parsed.success) return setError(t('reporter.invalidEmail'))
    search.mutate(parsed.data)
  }

  const total = report ? COUNT_KEYS.reduce((sum, key) => sum + report.counts[key], 0) : 0
  const summary = erased
    ? t('personalData.erasedSummary', {
        email: erased.email_masked,
        results: erased.counts.results,
        contacts: erased.counts.table_contacts + erased.counts.bug_contacts,
        logs: erased.counts.activity_mentions,
      })
    : ''

  return (
    <>
      <PageHeader title={t('personalData.title')} subtitle={t('personalData.subtitle')} />
      <div className="max-w-3xl space-y-6">
        <Section>
          <form
            onSubmit={submit}
            noValidate
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <TextField
              className="flex-1"
              label={t('personalData.email')}
              required
              type="email"
              inputMode="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" icon={Search} loading={search.isPending}>
              {t('personalData.search')}
            </Button>
          </form>
          <div className="mt-3">
            <FormAlert message={error} />
          </div>
        </Section>

        {report && (
          <Section title={report.email}>
            <div className="space-y-4">
              <div className="rounded-xl border border-line p-4">
                <p className="text-sm font-semibold">{t('personalData.account')}</p>
                {report.account ? (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                    {report.account.display_name}
                    {report.account.system_role && (
                      <Badge
                        tone="muted"
                        label={t(`codes.systemRole.${report.account.system_role}`)}
                      />
                    )}
                    {report.account.participations > 0 && (
                      <span className="text-ink-muted">
                        ·{' '}
                        {t('personalData.participations', { count: report.account.participations })}
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-ink-muted">{t('personalData.accountNone')}</p>
                )}
                {report.account?.is_permanent && (
                  <p className="mt-2 text-sm text-warning">{t('personalData.accountPermanent')}</p>
                )}
              </div>
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {COUNT_KEYS.map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-lg bg-neutral-soft px-3 py-2"
                  >
                    <dt className="text-sm">{t(`personalData.counts.${key}`)}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{report.counts[key]}</dd>
                  </div>
                ))}
              </dl>
              {total === 0 && !report.account ? (
                <p className="text-sm text-ink-muted">{t('personalData.nothing')}</p>
              ) : (
                <Button variant="danger" icon={Trash2} onClick={() => setConfirming(true)}>
                  {t('personalData.erase')}
                </Button>
              )}
            </div>
          </Section>
        )}

        {erased && (
          <Section>
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-lg font-semibold text-success">
                <CircleCheckBig aria-hidden="true" className="size-5" />
                {t('personalData.erased')}
              </p>
              <p className="rounded-xl bg-neutral-soft p-4 text-sm">{summary}</p>
              <p className="text-sm text-ink-muted">
                {t(`personalData.accountState.${erased.account}`)}
              </p>
              <p className="flex items-start gap-2 text-sm text-info">
                <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t('personalData.notify')}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={Copy}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(summary)
                      toast.show(t('personalData.copied'))
                    } catch {
                      toast.show(summary)
                    }
                  }}
                >
                  {t('personalData.copy')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setErased(null)
                    setEmail('')
                  }}
                >
                  {t('personalData.searchAgain')}
                </Button>
              </div>
            </div>
          </Section>
        )}
      </div>

      <ConfirmDialog
        open={confirming && report !== null}
        title={t('personalData.eraseTitle', { email: report?.email ?? '' })}
        body={t('personalData.eraseBody')}
        confirmLabel={t('personalData.erase')}
        busy={erase.isPending}
        onConfirm={() => report && erase.mutate(report.email)}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}
