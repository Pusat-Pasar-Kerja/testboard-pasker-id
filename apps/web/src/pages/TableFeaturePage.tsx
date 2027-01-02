import type { WorkshopCaseDto, WorkshopResultInput, WorkshopResultSaved } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  CircleCheckBig,
  CircleSlash,
  CircleX,
  CloudOff,
  Grid3x3,
  LoaderCircle,
  RotateCcw,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { FormAlert } from '../components/ui/Form'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { BlockedForm, FailedForm, type ProblemAnswer } from '../components/workshop/AnswerForms'
import { ProgressMeter } from '../components/workshop/ProgressMeter'
import { AnsweringAs, AskName } from '../components/workshop/TesterPicker'
import { useTesterName } from '../components/workshop/use-tester-name'
import { useWorkshopCases } from '../hooks/workshop-queries'
import { useTableSession } from '../layout/table-session'
import { apiErrorText } from '../lib/api-errors'
import { DOT, formatShortDateTime, toLocale } from '../lib/format'
import { asksWho, isRetryable } from '../lib/outbox'
import { clientId, isAnswered, type EasyResult } from '../lib/workshop'
import { useOutbox } from '../layout/outbox-state'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'

const RESULT_STYLE: Record<EasyResult, string> = {
  PASSED: 'bg-success text-white hover:bg-success/90',
  FAILED: 'bg-danger text-white hover:bg-danger/90',
  BLOCKED: 'bg-warning text-white hover:bg-warning/90',
}
const RESULT_ICON = { PASSED: CircleCheckBig, FAILED: CircleX, BLOCKED: CircleSlash } as const

function ScenarioBody({ scenario }: { scenario: WorkshopCaseDto }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl leading-snug font-bold sm:text-3xl">{scenario.title}</h1>
        {/* The code is only for organisers who help at the table: small, after the title. */}
        <p className="mt-1 font-mono text-xs text-ink-muted">{scenario.case_code}</p>
        {scenario.actor_label && (
          <p className="mt-2 text-lg text-ink-muted">
            {t('easy.case.actor', { actor: scenario.actor_label })}
          </p>
        )}
      </div>
      {scenario.preconditions && (
        <div>
          <h2 className="text-lg font-semibold">{t('easy.case.preparation')}</h2>
          <p className="mt-1 text-lg whitespace-pre-line">{scenario.preconditions}</p>
        </div>
      )}
      {scenario.steps.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold">{t('easy.case.steps')}</h2>
          <ol className="mt-2 space-y-2">
            {scenario.steps.map((step, index) => (
              <li key={index} className="flex gap-3 text-lg">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800">
                  {index + 1}
                </span>
                <span className="pt-0.5 whitespace-pre-line">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {scenario.expected_result && (
        <div className="rounded-2xl border-2 border-success/30 bg-success-soft p-4">
          <h2 className="text-lg font-semibold text-success">{t('easy.case.expected')}</h2>
          <p className="mt-1 text-lg whitespace-pre-line text-ink">{scenario.expected_result}</p>
        </div>
      )}
    </div>
  )
}

type Mode = 'choose' | 'FAILED' | 'BLOCKED'

/** One scenario: read it, try it, answer it. Keyed by scenario so state starts fresh. */
function ScenarioScreen({
  scenario,
  moduleId,
  onNext,
  hasNext,
}: {
  scenario: WorkshopCaseDto
  moduleId: string
  onNext: () => void
  hasNext: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const session = useTableSession()
  const tester = useTesterName(session.table.id)
  const runOpen = session.run?.status_code === 'ACTIVE'
  const [mode, setMode] = useState<Mode>('choose')
  const outbox = useOutbox()
  const queued = outbox.pending.find((e) => e.run_case_id === scenario.run_case_id)
  /** result null = kept on this device, waiting to be sent. */
  const [saved, setSaved] = useState<{
    status: EasyResult
    result: WorkshopResultSaved | null
  } | null>(null)
  const submission = useRef(clientId())
  const answered = isAnswered(scenario.latest?.status)
  const [changing, setChanging] = useState(false)

  type Answer = { status: EasyResult } & Partial<ProblemAnswer>
  const toInput = (input: Answer): WorkshopResultInput => ({
    result_status: input.status,
    note: input.note ?? null,
    block_reason: input.reason ?? null,
    tester_name: tester.name,
    evidence: input.evidence,
    same_as_defect_id: input.sameAs ?? null,
    client_id: submission.current,
  })
  const save = useMutation({
    mutationFn: (input: Answer) => ds.saveWorkshopResult(scenario.run_case_id, toInput(input)),
    onError: (error, input) => {
      // The names of the table changed meanwhile: ask who is answering once more.
      if (asksWho(error)) {
        tester.choose(null)
        void queryClient.invalidateQueries({ queryKey: ['workshop', 'session'] })
      }
      // No connection: keep the answer on this device and send it later (same client id).
      if (!isRetryable(error)) return
      outbox.add({
        client_id: submission.current,
        run_case_id: scenario.run_case_id,
        module_id: moduleId,
        title: `${scenario.case_code} - ${scenario.title}`,
        input: toInput(input),
        queued_at: new Date().toISOString(),
      })
      submission.current = clientId()
      setSaved({ status: input.status, result: null })
      setMode('choose')
      setChanging(false)
      save.reset()
    },
    onSuccess: async (result, input) => {
      submission.current = clientId()
      setSaved({ status: input.status, result })
      setMode('choose')
      setChanging(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workshop', 'cases', moduleId] }),
        queryClient.invalidateQueries({ queryKey: ['workshop', 'session'] }),
        queryClient.invalidateQueries({ queryKey: ['workshop', 'bugs'] }),
      ])
    },
  })
  const runClosedError =
    save.error instanceof ApiClientError && save.error.details[0]?.message === 'RUN_NOT_ACTIVE'

  const showButtons = runOpen && mode === 'choose' && !saved && (!(answered || queued) || changing)
  // Say who is answering first, so the result shows who it is from (ADR 0033).
  const answering = showButtons || (runOpen && mode !== 'choose' && !saved)

  return (
    <div className="space-y-6">
      <article className="rounded-3xl border border-line bg-surface p-5 shadow-xs sm:p-7">
        <ScenarioBody scenario={scenario} />
      </article>

      {queued && !saved && (
        <p className="flex items-center gap-2 rounded-2xl bg-warning-soft p-4 text-lg text-warning">
          <CloudOff aria-hidden="true" className="size-6 shrink-0" />
          {t('easy.case.queued', { result: t(`easy.result.${queued.input.result_status}`) })}
        </p>
      )}
      {answered && !saved && scenario.latest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <p className="text-lg">
            <span className="font-semibold">
              {t('easy.case.answered', { result: t(`easy.result.${scenario.latest.status}`) })}
            </span>{' '}
            <span className="text-ink-muted">
              {[scenario.latest.table_name, scenario.latest.tester_name].filter(Boolean).join(DOT)}
              {scenario.latest.at ? `${DOT}${formatShortDateTime(scenario.latest.at, locale)}` : ''}
            </span>
          </p>
          {runOpen && !changing && (
            <button
              type="button"
              onClick={() => setChanging(true)}
              className="inline-flex min-h-12 py-2 items-center gap-2 rounded-xl border border-line-strong px-4 font-semibold hover:bg-neutral-soft"
            >
              <RotateCcw aria-hidden="true" className="size-5" />
              {t('easy.case.change')}
            </button>
          )}
        </div>
      )}

      {!runOpen && (
        <p className="rounded-2xl bg-warning-soft p-4 text-lg text-warning">
          {t('easy.home.runClosed')}
        </p>
      )}
      {answering && (tester.name ? <AnsweringAs tester={tester} /> : <AskName tester={tester} />)}

      {showButtons && (
        <div className="space-y-3">
          <p className="text-center text-lg font-semibold">{t('easy.case.question')}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(['PASSED', 'FAILED', 'BLOCKED'] as const).map((status) => {
              const Icon = RESULT_ICON[status]
              return (
                <button
                  key={status}
                  type="button"
                  disabled={save.isPending || !tester.name}
                  onClick={() => (status === 'PASSED' ? save.mutate({ status }) : setMode(status))}
                  className={`flex min-h-24 py-3 flex-col items-center justify-center gap-1 rounded-2xl px-4 text-xl font-bold shadow-sm disabled:opacity-60 ${RESULT_STYLE[status]}`}
                >
                  {save.isPending && status === 'PASSED' ? (
                    <LoaderCircle aria-hidden="true" className="size-8 animate-spin" />
                  ) : (
                    <Icon aria-hidden="true" className="size-8" />
                  )}
                  {t(`easy.result.${status}`)}
                </button>
              )
            })}
          </div>
          <FormAlert
            message={
              mode === 'choose' && save.isError
                ? runClosedError
                  ? t('easy.home.runClosed')
                  : apiErrorText(t, save.error)
                : null
            }
          />
        </div>
      )}

      {mode === 'FAILED' && (
        <FailedForm
          scenario={scenario}
          moduleId={moduleId}
          sending={save.isPending}
          error={save.error}
          onCancel={() => setMode('choose')}
          onSend={(answer) => save.mutate({ status: 'FAILED', ...answer })}
        />
      )}
      {mode === 'BLOCKED' && (
        <BlockedForm
          scenario={scenario}
          moduleId={moduleId}
          sending={save.isPending}
          error={save.error}
          onCancel={() => setMode('choose')}
          onSend={(answer) => save.mutate({ status: 'BLOCKED', ...answer })}
        />
      )}

      {saved && (
        <div
          role="status"
          className={`space-y-4 rounded-3xl p-6 text-center ${saved.result ? 'bg-success-soft' : 'bg-warning-soft'}`}
        >
          {saved.result ? (
            <CircleCheckBig aria-hidden="true" className="mx-auto size-12 text-success" />
          ) : (
            <CloudOff aria-hidden="true" className="mx-auto size-12 text-warning" />
          )}
          <p className="text-2xl font-bold">
            {saved.result ? t('easy.saved.title') : t('easy.saved.queuedTitle')}
          </p>
          <p className="text-lg">
            {!saved.result
              ? t('easy.saved.queued')
              : saved.result.defect
                ? saved.result.defect.created
                  ? t('easy.saved.newBug', { code: saved.result.defect.bug_code })
                  : t('easy.saved.sameBug', { code: saved.result.defect.bug_code })
                : t('easy.saved.answer', { result: t(`easy.result.${saved.status}`) })}
          </p>
          {hasNext ? (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-16 py-3 w-full items-center justify-center gap-3 rounded-2xl bg-brand-700 px-6 text-xl font-semibold text-white shadow-sm hover:bg-brand-800 sm:w-auto"
            >
              {t('easy.saved.next')}
              <ArrowRight aria-hidden="true" className="size-6" />
            </button>
          ) : (
            <Link
              to="/meja/kerja"
              className="inline-flex min-h-16 py-3 items-center justify-center gap-3 rounded-2xl bg-brand-700 px-6 text-xl font-semibold text-white shadow-sm"
            >
              {t('easy.saved.allDone')}
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

function ScenarioGrid({
  cases,
  current,
  onPick,
  onClose,
}: {
  cases: WorkshopCaseDto[]
  current: number
  onPick: (index: number) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const outbox = useOutbox()
  const color = (c: WorkshopCaseDto) =>
    outbox.pending.some((e) => e.run_case_id === c.run_case_id)
      ? 'border-2 border-dashed border-warning bg-warning-soft text-warning'
      : !c.latest
        ? 'border border-line-strong bg-surface text-ink'
        : c.latest.status === 'PASSED'
          ? 'bg-success text-white'
          : c.latest.status === 'FAILED'
            ? 'bg-danger text-white'
            : 'bg-warning text-white'
  return (
    <section
      aria-label={t('easy.grid.title')}
      className="rounded-3xl border border-line bg-surface p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t('easy.grid.title')}</h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold hover:bg-neutral-soft"
        >
          <X aria-hidden="true" className="size-5" />
          {t('easy.grid.close')}
        </button>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{t('easy.grid.legend')}</p>
      <ol className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8">
        {cases.map((c, index) => (
          <li key={c.run_case_id}>
            <button
              type="button"
              onClick={() => onPick(index)}
              aria-current={index === current ? 'step' : undefined}
              aria-label={t('easy.grid.item', {
                n: index + 1,
                title: c.title,
                result: c.latest ? t(`easy.result.${c.latest.status}`) : t('easy.result.NOT_RUN'),
              })}
              className={`inline-flex size-12 items-center justify-center rounded-xl text-lg font-semibold ${color(c)} ${index === current ? 'ring-4 ring-brand-300' : ''}`}
            >
              {index + 1}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Scenarios of one feature for a table, one at a time (Mode Mudah). */
export function TableFeaturePage() {
  const { t } = useTranslation()
  const { moduleId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const session = useTableSession()
  const feature = session.features.find((f) => f.module.id === moduleId)
  const cases = useWorkshopCases(moduleId)
  const [gridOpen, setGridOpen] = useState(false)

  const list = useMemo(() => cases.data ?? [], [cases.data])
  const requested = Number(params.get('n'))
  const firstOpen = list.findIndex((c) => !c.latest)
  // The scenario on screen is remembered by id, so answering it never jumps to the next open
  // one before the participant has seen "Tersimpan" (the address only changes on purpose).
  const [pinnedId, setPinnedId] = useState<string | null>(null)
  const fromAddress = requested >= 1 && requested <= list.length ? requested - 1 : -1
  const fromPin = pinnedId ? list.findIndex((c) => c.run_case_id === pinnedId) : -1
  const index = fromAddress >= 0 ? fromAddress : fromPin >= 0 ? fromPin : Math.max(0, firstOpen)
  const shown = list[index]?.run_case_id ?? null
  if (shown && shown !== pinnedId) setPinnedId(shown)
  const go = (target: number) => {
    setPinnedId(list[target]?.run_case_id ?? null)
    setParams({ n: String(target + 1) })
    setGridOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (!feature) return <EmptyState description={t('easy.feature.notYours')} />
  const scenario = list[index]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/meja/kerja"
          className="inline-flex min-h-12 py-2 items-center gap-2 rounded-xl px-3 text-lg font-semibold text-brand-700 hover:bg-brand-50"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          {t('easy.feature.back')}
        </Link>
        <button
          type="button"
          onClick={() => setGridOpen((v) => !v)}
          aria-expanded={gridOpen}
          className="inline-flex min-h-12 py-2 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 font-semibold hover:bg-neutral-soft"
        >
          <Grid3x3 aria-hidden="true" className="size-5" />
          {t('easy.feature.all')}
        </button>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-lg font-semibold">{feature.module.name}</p>
        {list.length > 0 && (
          <p className="text-ink-muted">
            {t('easy.feature.position', { n: index + 1, total: list.length })}
          </p>
        )}
        <div className="mt-2">
          <ProgressMeter counts={feature.progress} headline={false} />
        </div>
      </div>

      {gridOpen && list.length > 0 && (
        <ScenarioGrid cases={list} current={index} onPick={go} onClose={() => setGridOpen(false)} />
      )}

      {cases.isPending && <LoadingState rows={5} />}
      {cases.isError && <ErrorState error={cases.error} onRetry={() => void cases.refetch()} />}
      {cases.isSuccess && list.length === 0 && <EmptyState description={t('easy.feature.empty')} />}
      {scenario && (
        <>
          <ScenarioScreen
            key={scenario.run_case_id}
            scenario={scenario}
            moduleId={moduleId}
            hasNext={index < list.length - 1}
            onNext={() => {
              const nextOpen = list.findIndex((c, i) => i > index && !c.latest)
              go(nextOpen >= 0 ? nextOpen : Math.min(list.length - 1, index + 1))
            }}
          />
          {/* Side by side while both words fit; with large text on a phone one below the other. */}
          <nav aria-label={t('easy.feature.nav')} className="@container pt-2">
            <div className="grid grid-cols-2 gap-3 @max-[20rem]:grid-cols-1 sm:flex sm:justify-between">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => go(index - 1)}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-2 py-2 text-lg font-semibold hover:bg-neutral-soft disabled:opacity-40 sm:px-5"
              >
                <ArrowLeft aria-hidden="true" className="size-5" />
                {t('easy.feature.previous')}
              </button>
              <button
                type="button"
                disabled={index >= list.length - 1}
                onClick={() => go(index + 1)}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-2 py-2 text-lg font-semibold hover:bg-neutral-soft disabled:opacity-40 sm:px-5"
              >
                {t('easy.feature.nextPlain')}
                <ArrowRight aria-hidden="true" className="size-5" />
              </button>
            </div>
          </nav>
        </>
      )}
    </div>
  )
}
