import { formalDateId, formatWib, longDateId, type UatMinutesDto } from '@testboard/shared'
import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router'
import { ErrorState, LoadingState } from '../components/ui/States'
import { useUatParticipants } from '../hooks/structure-queries'
import { groupLabel } from '../lib/uat'
import { useDataSource } from '../services/use-data-source'
import { DOT } from '../lib/format'

const CELL = 'border border-[#6b7280] px-2 py-1.5'
const DOTS = '..............................'

function PrintBar({ hint }: { hint: string }) {
  const { t } = useTranslation()
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <p className="text-ink-muted">{hint}</p>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex min-h-12 py-2 items-center gap-2 rounded-xl bg-brand-700 px-5 font-semibold text-white hover:bg-brand-800"
      >
        <Printer aria-hidden="true" className="size-5" />
        {t('workshop.print.print')}
      </button>
    </div>
  )
}

function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[210mm] bg-white p-8 font-[Arial,Helvetica,sans-serif] text-[15px] leading-relaxed lining-nums text-[#111827] print:max-w-none print:p-0">
      {children}
    </div>
  )
}

function Letterhead() {
  const { t } = useTranslation()
  return (
    <header className="mb-6 border-b-4 border-double border-[#111827] pb-3 text-center">
      <p className="text-lg font-bold tracking-wide uppercase">{t('minutesDoc.ministry')}</p>
      <p className="text-base font-semibold uppercase">{t('minutesDoc.unit')}</p>
    </header>
  )
}

function useMinutes() {
  const ds = useDataSource()
  const { projectCode = '', uatId = '' } = useParams()
  return useQuery({
    queryKey: ['uat-minutes', projectCode, uatId],
    queryFn: () => ds.getUatMinutes(projectCode, uatId),
  })
}

/** Dates written the way each language writes them in an official record. */
function useDates() {
  const { i18n } = useTranslation()
  const english = i18n.resolvedLanguage === 'en'
  const en = (day: string, weekday: boolean) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      ...(weekday ? ({ weekday: 'long' } as const) : {}),
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  return {
    /** "Rabu, tanggal dua bulan Desember tahun ... (02-12-2026)". */
    spoken: (day: string) => (english ? en(day, true) : formalDateId(day)),
    /** "2 Desember 2026". */
    short: (day: string) => (english ? en(day, false) : longDateId(day)),
    /** "Rabu, 2 Desember 2026". */
    weekday: (day: string) =>
      english ? en(day, true) : `${formalDateId(day).split(',')[0]}, ${longDateId(day)}`,
  }
}

/** The day of the record: the one typed by the Admin, else the last day of the UAT (WIB). */
const dayOf = (data: UatMinutesDto) =>
  data.minutes.date ||
  formatWib(data.uat.ends_at, false) ||
  formatWib(new Date().toISOString(), false)

/** The day for the attendance list: typed, or the UAT's only day. */
const eventDay = (data: UatMinutesDto) => {
  if (data.minutes.date) return data.minutes.date
  const first = formatWib(data.uat.starts_at, false)
  const last = formatWib(data.uat.ends_at, false)
  return first && (!last || first === last) ? first : null
}

/**
 * Berita Acara UAT (ADR 0024): the Admin's fields (number, place, date, conclusion, signers)
 * around the figures of the UAT, written like an official record, ready for A4.
 */
export function PrintMinutesPage() {
  const { t } = useTranslation()
  const dates = useDates()
  const minutes = useMinutes()
  if (minutes.isPending) {
    return (
      <div className="p-8">
        <LoadingState rows={6} />
      </div>
    )
  }
  if (minutes.isError) {
    return (
      <div className="p-8">
        <ErrorState error={minutes.error} />
      </div>
    )
  }
  const data = minutes.data
  const m = data.minutes
  const day = dayOf(data)
  const notTried = (c: { total: number; tried: number }) => Math.max(0, c.total - c.tried)
  const period = [data.uat.starts_at, data.uat.ends_at]
    .filter((d): d is string => Boolean(d))
    .map((d) => dates.short(formatWib(d, false)))
    .filter((d, i, all) => all.indexOf(d) === i)
    .join(` ${t('minutesDoc.until')} `)
  const severity = data.defects.by_severity

  return (
    <Paper>
      <PrintBar hint={t('minutesDoc.printHint')} />
      {m.letterhead && <Letterhead />}
      <div className="text-center">
        <h1 className="text-xl font-bold tracking-wide uppercase underline underline-offset-4">
          {t('minutesDoc.title')}
        </h1>
        <p className="font-bold uppercase">{t('minutesDoc.subtitle')}</p>
        <p className="font-bold">{data.uat.name}</p>
        <p className="mt-1">
          {t('minutesDoc.number')}: {m.number || DOTS}
        </p>
      </div>

      <p className="mt-6 text-justify">
        {t('minutesDoc.opening', {
          date: dates.spoken(day),
          place: m.place || DOTS,
          uat: data.uat.name,
          project: data.project.name,
          phase: data.uat.phase ? t('minutesDoc.phase', { phase: data.uat.phase }) : '',
        })}
      </p>

      <ol className="mt-4 list-decimal space-y-4 pl-6 text-justify">
        <li>
          <span className="font-semibold">{t('minutesDoc.execution')}</span>{' '}
          {t('minutesDoc.executionBody', {
            period: period || DOTS,
            people: data.participants,
            groups: data.groups,
          })}
        </li>
        <li>
          <span className="font-semibold">{t('minutesDoc.scope')}</span>
          <table className="mt-2 w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#f3f4f6]">
                <th className={`${CELL} w-8 text-left`}>{t('minutesDoc.no')}</th>
                <th className={`${CELL} text-left`}>{t('minutesDoc.feature')}</th>
                <th className={`${CELL} text-right`}>{t('minutesDoc.scenarios')}</th>
                <th className={`${CELL} text-right`}>{t('codes.execution.PASSED')}</th>
                <th className={`${CELL} text-right`}>{t('codes.execution.FAILED')}</th>
                <th className={`${CELL} text-right`}>{t('codes.execution.BLOCKED')}</th>
                <th className={`${CELL} text-right`}>{t('codes.execution.SKIPPED')}</th>
                <th className={`${CELL} text-right`}>{t('codes.execution.NOT_RUN')}</th>
              </tr>
            </thead>
            <tbody>
              {data.features.map((f, index) => (
                <tr key={f.module_code}>
                  <td className={CELL}>{index + 1}</td>
                  <td className={CELL}>{f.name}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{f.counts.total}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{f.counts.passed}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{f.counts.failed}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{f.counts.blocked}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{f.counts.skipped}</td>
                  <td className={`${CELL} text-right tabular-nums`}>{notTried(f.counts)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className={CELL} colSpan={2}>
                  {t('minutesDoc.total')}
                </td>
                <td className={`${CELL} text-right tabular-nums`}>{data.totals.total}</td>
                <td className={`${CELL} text-right tabular-nums`}>{data.totals.passed}</td>
                <td className={`${CELL} text-right tabular-nums`}>{data.totals.failed}</td>
                <td className={`${CELL} text-right tabular-nums`}>{data.totals.blocked}</td>
                <td className={`${CELL} text-right tabular-nums`}>{data.totals.skipped}</td>
                <td className={`${CELL} text-right tabular-nums`}>{notTried(data.totals)}</td>
              </tr>
            </tbody>
          </table>
        </li>
        <li>
          <span className="font-semibold">{t('minutesDoc.problems')}</span>{' '}
          {t('minutesDoc.problemsBody', {
            total: data.defects.total,
            open: data.defects.open,
            critical: severity.CRITICAL,
            high: severity.HIGH,
            medium: severity.MEDIUM,
            low: severity.LOW,
            info: severity.INFO,
          })}
        </li>
        <li>
          <span className="font-semibold">{t('minutesDoc.conclusion')}</span>{' '}
          <span className="whitespace-pre-line">{m.conclusion || DOTS}</span>
        </li>
        {m.notes && (
          <li>
            <span className="font-semibold">{t('minutesDoc.notes')}</span>{' '}
            <span className="whitespace-pre-line">{m.notes}</span>
          </li>
        )}
      </ol>

      <p className="mt-6 text-justify">{t('minutesDoc.closing')}</p>
      <p className="mt-6 text-right">
        {m.place || DOTS}, {dates.short(day)}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-x-10 gap-y-8 break-inside-avoid">
        {(m.signers.length > 0 ? m.signers : [{ role: '', name: '', position: '', nip: '' }]).map(
          (signer, index) => (
            <div key={index} className="text-center">
              <p className="font-semibold">{signer.role || ' '}</p>
              <div className="h-24" />
              <p className="font-bold underline underline-offset-2">{signer.name || DOTS}</p>
              {signer.position && <p>{signer.position}</p>}
              {signer.nip && (
                <p>
                  {t('minutesDoc.nip')} {signer.nip}
                </p>
              )}
            </div>
          ),
        )}
      </div>
    </Paper>
  )
}

/**
 * Daftar hadir (ADR 0024): the UAT's people by group, with a column to sign, and empty rows
 * for anyone who comes without being listed. No certificates.
 */
export function PrintAttendancePage() {
  const { t } = useTranslation()
  const dates = useDates()
  const { projectCode = '', uatId = '' } = useParams()
  const [params] = useSearchParams()
  const blank = Math.min(40, Math.max(0, Number(params.get('kosong') ?? 10) || 0))
  const minutes = useMinutes()
  const people = useUatParticipants(projectCode, uatId)
  if (minutes.isPending || people.isPending) {
    return (
      <div className="p-8">
        <LoadingState rows={6} />
      </div>
    )
  }
  if (minutes.isError || people.isError) {
    return (
      <div className="p-8">
        <ErrorState error={minutes.error ?? people.error} />
      </div>
    )
  }
  const data = minutes.data
  const day = eventDay(data)
  const rows = [
    ...people.data.map((p) => ({
      name: p.name,
      group: p.group ? groupLabel(t, p.group) : '',
    })),
    ...Array.from({ length: blank }, () => ({ name: '', group: '' })),
  ]
  return (
    <Paper>
      <PrintBar hint={t('attendanceDoc.printHint')} />
      {data.minutes.letterhead && <Letterhead />}
      <div className="text-center">
        <h1 className="text-xl font-bold tracking-wide uppercase">{t('attendanceDoc.title')}</h1>
        <p className="font-bold">
          {t('minutesDoc.subtitleShort')} {data.uat.name}
        </p>
      </div>
      <table className="mt-4 text-sm">
        <tbody>
          <tr>
            <td className="pr-3">{t('attendanceDoc.day')}</td>
            <td>: {day ? dates.weekday(day) : DOTS}</td>
          </tr>
          <tr>
            <td className="pr-3">{t('attendanceDoc.place')}</td>
            <td>: {data.minutes.place || DOTS}</td>
          </tr>
          <tr>
            <td className="pr-3">{t('attendanceDoc.project')}</td>
            <td>
              : {data.project.name}
              {data.uat.phase ? `${DOT}${data.uat.phase}` : ''}
            </td>
          </tr>
        </tbody>
      </table>
      <table className="mt-4 w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-[#f3f4f6]">
            <th className={`${CELL} w-8 text-left`}>{t('minutesDoc.no')}</th>
            <th className={`${CELL} text-left`}>{t('attendanceDoc.name')}</th>
            <th className={`${CELL} w-28 text-left`}>{t('attendanceDoc.group')}</th>
            <th className={`${CELL} w-40 text-left`}>{t('attendanceDoc.unit')}</th>
            <th className={`${CELL} w-48 text-left`} colSpan={2}>
              {t('attendanceDoc.signature')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="h-10 break-inside-avoid">
              <td className={CELL}>{index + 1}</td>
              <td className={CELL}>{row.name}</td>
              <td className={CELL}>{row.group}</td>
              <td className={CELL} />
              {/* Signatures alternate left and right, as on Indonesian attendance lists. */}
              <td className={`${CELL} w-24 align-top text-[11px]`}>
                {index % 2 === 0 ? `${index + 1}.` : ''}
              </td>
              <td className={`${CELL} w-24 align-top text-[11px]`}>
                {index % 2 === 1 ? `${index + 1}.` : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Paper>
  )
}
