import {
  BLOCK_REASONS,
  isOpenDefect,
  isProblemResult,
  type BlockReason,
  type WorkshopBugDto,
  type WorkshopCaseDto,
} from '@testboard/shared'
import { LoaderCircle, RotateCcw, ThumbsUp, X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useDebounced } from '../../hooks/use-debounced'
import { useWorkshopBugs } from '../../hooks/workshop-queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { FormAlert } from '../ui/Form'
import { PhotoPicker } from './PhotoPicker'
import { usePhotoUploads } from './use-photo-uploads'

/** What a table sends with "Tidak Sesuai" or "Tidak Bisa Dicoba". */
export interface ProblemAnswer {
  note: string | null
  reason?: BlockReason
  sameAs?: string | null
  evidence?: { file_id: string }[]
}

interface AnswerFormProps {
  scenario: WorkshopCaseDto
  moduleId: string
  sending: boolean
  error: unknown
  onCancel: () => void
  onSend: (answer: ProblemAnswer) => void
}

/**
 * "Sudah ada yang melaporkan?": open problems of this scenario, then the ones described with
 * nearly the same words. One this table already reported or confirmed is chosen from the
 * start: trying again and failing again is the same problem, not a new one.
 */
function useSameProblem(scenario: WorkshopCaseDto, moduleId: string, text: string) {
  const [choice, choose] = useState<WorkshopBugDto | null>()
  const query = useDebounced(text.trim(), 600)
  const suggestions = useWorkshopBugs(
    { q: query, module: moduleId, run_case: scenario.run_case_id },
    query.length >= 8,
  )
  const known = useWorkshopBugs({ module: moduleId }, scenario.bugs.length > 0)
  const ofScenario = (known.data ?? []).filter(
    (b) => isOpenDefect(b.status_code) && scenario.bugs.some((x) => x.id === b.id),
  )
  const typed = (suggestions.data ?? []).filter((b) => !ofScenario.some((x) => x.id === b.id))
  const own = ofScenario.find((b) => b.confirmed_by_me) ?? null
  return {
    candidates: [...ofScenario, ...typed],
    chosen: choice === undefined ? own : choice,
    /** Chosen by itself, because this table already has this problem. */
    suggested: choice === undefined && own !== null,
    choose,
  }
}

function BugSuggestion({
  bug,
  chosen,
  onChoose,
}: {
  bug: WorkshopBugDto
  chosen: boolean
  onChoose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const photo = bug.files.find((f) => f.ready)
  return (
    <li
      className={`flex gap-3 rounded-2xl border-2 p-4 ${chosen ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface'}`}
    >
      {photo && (
        <img
          src={ds.workshopFileUrl(photo.id, 'thumbnail')}
          alt=""
          className="size-20 shrink-0 rounded-lg object-cover"
          loading="lazy"
        />
      )}
      <div className="min-w-0 flex-1">
        {/* Participants recognise a problem by its words and photo, not by its code. */}
        {bug.table_name && (
          <p className="text-sm text-ink-muted">
            {t('easy.bugs.reportedBy', { table: bug.table_name })}
          </p>
        )}
        <p className="text-lg font-semibold break-words">{bug.title}</p>
        {bug.description && <p className="line-clamp-2 text-ink-muted">{bug.description}</p>}
        {bug.confirmations > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-pastel-peach-ink">
            <ThumbsUp aria-hidden="true" className="size-4" />
            {t('easy.bugs.alsoSeen', { count: bug.confirmations })}
          </p>
        )}
        {!chosen && (
          <button
            type="button"
            onClick={onChoose}
            className="mt-2 inline-flex min-h-12 py-2 items-center gap-2 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800"
          >
            <ThumbsUp aria-hidden="true" className="size-5" />
            {t('easy.failed.same')}
          </button>
        )}
      </div>
    </li>
  )
}

function SameProblem({ same }: { same: ReturnType<typeof useSameProblem> }) {
  const { t } = useTranslation()
  const shown = same.chosen ? [same.chosen] : same.candidates.slice(0, 4)
  if (shown.length === 0) return null
  return (
    <div>
      <p className="text-lg font-semibold">
        {t(same.suggested ? 'easy.failed.yours' : 'easy.failed.maybeSame')}
      </p>
      <p className="text-ink-muted">
        {t(same.suggested ? 'easy.failed.yoursHint' : 'easy.failed.maybeSameHint')}
      </p>
      <ul className="mt-3 space-y-3">
        {shown.map((bug) => (
          <BugSuggestion
            key={bug.id}
            bug={bug}
            chosen={same.chosen?.id === bug.id}
            onChoose={() => same.choose(bug)}
          />
        ))}
      </ul>
      {same.chosen && (
        <button
          type="button"
          onClick={() => same.choose(null)}
          className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-brand-700"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          {t('easy.failed.notSame')}
        </button>
      )}
    </div>
  )
}

function FormShell({
  title,
  tone,
  onCancel,
  children,
}: {
  title: string
  tone: 'danger' | 'warning'
  onCancel: () => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div
      className={`space-y-5 rounded-3xl border-2 bg-surface p-5 ${tone === 'danger' ? 'border-danger/30' : 'border-warning/40'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className={`text-xl font-bold ${tone === 'danger' ? 'text-danger' : 'text-warning'}`}>
          {title}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold text-ink-muted hover:bg-neutral-soft"
        >
          <X aria-hidden="true" className="size-5" />
          {t('easy.cancel')}
        </button>
      </div>
      {children}
    </div>
  )
}

/** The big send button, with everything that is still missing said right under it. */
function SendButton({
  label,
  tone,
  sending,
  uploading,
  missing,
  onClick,
}: {
  label: string
  tone: 'danger' | 'warning'
  sending: boolean
  uploading: boolean
  missing: string[]
  onClick: () => void
}) {
  const { t } = useTranslation()
  return (
    <>
      {uploading && (
        <p className="flex items-center gap-2 text-ink-muted" role="status">
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          {t('easy.photo.waiting')}
        </p>
      )}
      <button
        type="button"
        disabled={sending || uploading}
        onClick={onClick}
        className={`inline-flex min-h-16 py-3 w-full items-center justify-center gap-3 rounded-2xl px-6 text-xl font-semibold text-white shadow-sm disabled:opacity-50 ${tone === 'danger' ? 'bg-danger hover:bg-danger/90' : 'bg-warning hover:bg-warning/90'}`}
      >
        {sending && <LoaderCircle aria-hidden="true" className="size-6 animate-spin" />}
        {label}
      </button>
      {missing.map((text) => (
        <p key={text} role="alert" className="text-lg font-semibold text-danger">
          {text}
        </p>
      ))}
    </>
  )
}

/** "Tidak Sesuai": what happened, photos, and "sudah ada yang melaporkan?" before sending. */
export function FailedForm({
  scenario,
  moduleId,
  sending,
  error,
  onCancel,
  onSend,
}: AnswerFormProps) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const uploads = usePhotoUploads()
  const same = useSameProblem(scenario, moduleId, note)
  const noNote = !same.chosen && note.trim().length < 3
  const noPhoto = uploads.readyCount === 0
  return (
    <FormShell title={t('easy.failed.title')} tone="danger" onCancel={onCancel}>
      <label className="block">
        <span className="block text-lg font-semibold">{t('easy.failed.what')}</span>
        <span className="block text-sm text-ink-muted">{t('easy.failed.whatHint')}</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          maxLength={5000}
          aria-invalid={(tried && noNote) || undefined}
          className={`mt-2 block w-full rounded-2xl border-2 bg-surface p-3 text-lg ${tried && noNote ? 'border-danger' : 'border-line-strong'}`}
        />
      </label>
      <PhotoPicker uploads={uploads} required />
      <SameProblem same={same} />
      <FormAlert message={error ? apiErrorText(t, error) : null} />
      <SendButton
        tone="danger"
        label={t(same.chosen ? 'easy.failed.sendSame' : 'easy.failed.send')}
        sending={sending}
        uploading={uploads.busy}
        missing={
          tried
            ? [
                ...(noNote ? [t('easy.failed.noteRequired')] : []),
                ...(noPhoto ? [t('evidence.required')] : []),
              ]
            : []
        }
        onClick={() => {
          setTried(true)
          if (noNote || noPhoto) return
          onSend({
            note: note.trim() || null,
            sameAs: same.chosen?.id ?? null,
            evidence: uploads.evidence(),
          })
        }}
      />
    </FormShell>
  )
}

/**
 * "Tidak Bisa Dicoba": the reason first. A page that shows an error or does not open is a
 * problem too, so it asks for a photo and goes into Bug Reporting (ADR 0033).
 */
export function BlockedForm({
  scenario,
  moduleId,
  sending,
  error,
  onCancel,
  onSend,
}: AnswerFormProps) {
  const { t } = useTranslation()
  const question = useId()
  const [reason, setReason] = useState<BlockReason | null>(null)
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const uploads = usePhotoUploads()
  const isProblem = isProblemResult('BLOCKED', reason)
  const same = useSameProblem(scenario, moduleId, isProblem ? text : '')
  const noPhoto = isProblem && uploads.readyCount === 0
  return (
    <FormShell title={t('easy.blocked.title')} tone="warning" onCancel={onCancel}>
      <div>
        <p id={question} className="text-lg font-semibold">
          {t('easy.blocked.why')}
        </p>
        <div
          role="radiogroup"
          aria-labelledby={question}
          className="mt-2 grid gap-2 sm:grid-cols-2"
        >
          {BLOCK_REASONS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={reason === value}
              onClick={() => setReason(value)}
              className={`min-h-14 py-2 rounded-xl px-4 text-left text-lg font-semibold ${
                reason === value
                  ? 'bg-brand-700 text-white'
                  : 'border border-line-strong bg-surface hover:bg-neutral-soft'
              }`}
            >
              {t(`easy.blocked.reason.${value}`)}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="block text-lg font-semibold">{t('easy.blocked.more')}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={2000}
          className="mt-2 block w-full rounded-2xl border-2 border-line-strong bg-surface p-3 text-lg"
        />
      </label>
      {isProblem && (
        <>
          <p className="rounded-xl bg-warning-soft p-3 text-lg text-warning">
            {t('easy.blocked.pageHint')}
          </p>
          <PhotoPicker uploads={uploads} required />
          <SameProblem same={same} />
        </>
      )}
      <FormAlert message={error ? apiErrorText(t, error) : null} />
      <SendButton
        tone="warning"
        label={t(isProblem && same.chosen ? 'easy.failed.sendSame' : 'easy.blocked.send')}
        sending={sending}
        uploading={isProblem && uploads.busy}
        missing={
          tried
            ? [
                ...(reason ? [] : [t('easy.blocked.reasonRequired')]),
                ...(noPhoto ? [t('evidence.required')] : []),
              ]
            : []
        }
        onClick={() => {
          setTried(true)
          if (!reason || noPhoto) return
          onSend({
            note: [t(`easy.blocked.reason.${reason}`), text.trim()].filter(Boolean).join(' - '),
            reason,
            ...(isProblem ? { sameAs: same.chosen?.id ?? null, evidence: uploads.evidence() } : {}),
          })
        }}
      />
    </FormShell>
  )
}
