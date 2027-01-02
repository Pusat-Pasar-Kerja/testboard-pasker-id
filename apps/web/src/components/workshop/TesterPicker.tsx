import { emailSchema, type TableSessionMember, type WorkshopSessionDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, KeyRound, LockKeyhole, Pencil, Plus, Trash2, UserRound } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useTableSession } from '../../layout/table-session'
import { apiErrorText } from '../../lib/api-errors'
import { isRetryable } from '../../lib/outbox'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { FormAlert } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { memberNamed, type Tester } from './use-tester-name'

/**
 * The names of this table. People an Admin listed with an e-mail (they have an account)
 * stay as they are; the table can add or remove the other names.
 */
function MembersDialog({
  members,
  onClose,
}: {
  members: TableSessionMember[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const fixed = members.filter((m) => m.account !== 'NONE')
  const [list, setList] = useState(members.filter((m) => m.account === 'NONE').map((m) => m.name))
  const [draft, setDraft] = useState('')
  const save = useMutation({
    mutationFn: (names: string[]) => ds.updateWorkshopMembers(names),
    onSuccess: (session) => {
      queryClient.setQueryData(['workshop', 'session'], session)
      onClose()
    },
  })
  const taken = (value: string) =>
    [...fixed.map((m) => m.name), ...list].some(
      (name) => name.toLocaleLowerCase('id') === value.toLocaleLowerCase('id'),
    )
  const add = (event?: FormEvent) => {
    event?.preventDefault()
    const value = draft.trim()
    if (value && !taken(value)) setList([...list, value])
    setDraft('')
  }
  return (
    <FormDialog
      open
      title={t('easy.members.title')}
      description={t('easy.members.hint')}
      submitLabel={t('easy.members.save')}
      busy={save.isPending}
      onSubmit={() => {
        const value = draft.trim()
        save.mutate(value && !taken(value) ? [...list, value] : list)
      }}
      onCancel={onClose}
    >
      <ul className="space-y-2">
        {fixed.map((member) => (
          <li
            key={member.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-lg"
          >
            <span>{member.name}</span>
            <span className="inline-flex items-center gap-1 text-sm text-ink-muted">
              <LockKeyhole aria-hidden="true" className="size-4" />
              {t('easy.members.hasAccount')}
            </span>
          </li>
        ))}
        {list.map((member) => (
          <li
            key={member}
            className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-lg"
          >
            <span>{member}</span>
            <button
              type="button"
              onClick={() => setList(list.filter((m) => m !== member))}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-danger hover:bg-danger-soft"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              {t('easy.members.remove', { name: member })}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <label className="flex-1">
          <span className="sr-only">{t('easy.members.newName')}</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            maxLength={100}
            placeholder={t('easy.members.newName')}
            className="min-h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-lg"
          />
        </label>
        <button
          type="button"
          onClick={() => add()}
          className="inline-flex min-h-12 py-2 items-center gap-1 rounded-xl border border-line-strong px-4 font-semibold hover:bg-neutral-soft"
        >
          <Plus aria-hidden="true" className="size-5" />
          {t('easy.members.add')}
        </button>
      </div>
      <FormAlert message={save.isError ? apiErrorText(t, save.error) : null} />
    </FormDialog>
  )
}

/**
 * "Aktifkan akun saya" (ADR 0018): a person an Admin listed with an e-mail chooses their own
 * password here, once. They can then sign in with that e-mail anywhere.
 */
function ActivateDialog({
  members,
  onClose,
}: {
  members: TableSessionMember[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const waiting = members.filter((m) => m.account === 'NOT_ACTIVATED')
  const [chosen, setChosen] = useState<TableSessionMember | null>(
    waiting.length === 1 ? (waiting[0] ?? null) : null,
  )
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const activate = useMutation({
    mutationFn: () => ds.activateTableMember(chosen?.id ?? '', password),
    onSuccess: (session) => {
      queryClient.setQueryData(['workshop', 'session'], session)
      setDone(true)
    },
    onError: (error) => {
      const field = error instanceof ApiClientError ? error.details[0]?.message : undefined
      setProblem(
        field === 'ALREADY_ACTIVE' ? t('easy.activate.alreadyActive') : apiErrorText(t, error),
      )
    },
  })

  if (done && chosen) {
    return (
      <FormDialog
        open
        title={t('easy.activate.doneTitle')}
        description={t('easy.activate.doneBody', { email: chosen.email_hint ?? '' })}
        submitLabel={t('actions.close')}
        hideCancel
        onSubmit={onClose}
        onCancel={onClose}
      >
        <p className="flex items-center gap-2 rounded-xl bg-success-soft p-4 text-success">
          <Check aria-hidden="true" className="size-5" />
          {t('easy.activate.doneNote')}
        </p>
      </FormDialog>
    )
  }

  return (
    <FormDialog
      open
      title={t('easy.activate.title')}
      description={t('easy.activate.intro')}
      submitLabel={t('easy.activate.submit')}
      busy={activate.isPending}
      onSubmit={() => {
        setProblem(null)
        if (!chosen) return setProblem(t('easy.activate.chooseFirst'))
        if (password.length < 8) return setProblem(t('easy.activate.tooShort'))
        if (password !== repeat) return setProblem(t('easy.activate.mismatch'))
        activate.mutate()
      }}
      onCancel={onClose}
    >
      <fieldset>
        <legend className="text-lg font-semibold">{t('easy.activate.who')}</legend>
        <div className="mt-2 flex flex-col gap-2">
          {waiting.map((member) => (
            <label
              key={member.id}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-2 text-lg ${
                chosen?.id === member.id ? 'border-brand-600 bg-brand-50' : 'border-line'
              }`}
            >
              <input
                type="radio"
                name="activate-member"
                checked={chosen?.id === member.id}
                onChange={() => setChosen(member)}
                className="size-5 accent-brand-700"
              />
              <span>
                <span className="block font-semibold">{member.name}</span>
                {member.email_hint && (
                  <span className="block text-sm text-ink-muted">{member.email_hint}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="block text-lg font-semibold">{t('easy.activate.password')}</span>
        <span className="block text-sm text-ink-muted">{t('easy.activate.passwordHint')}</span>
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 block min-h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-lg"
        />
      </label>
      <label className="block">
        <span className="block text-lg font-semibold">{t('easy.activate.repeat')}</span>
        <input
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          className="mt-1 block min-h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-lg"
        />
      </label>
      <FormAlert message={problem} />
    </FormDialog>
  )
}

/**
 * A member's own e-mail, asked once the first time their name is picked (ADR 0021). It is a
 * contact for the team, never an account, and it is never shown in full on the table.
 */
function EmailDialog({
  member,
  onClose,
  onSaved,
}: {
  member: TableSessionMember
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () => ds.setTableMemberContact(member.id, { email: email.trim(), consent: true }),
    onSuccess: (updated) => {
      queryClient.setQueryData<WorkshopSessionDto>(['workshop', 'session'], (session) =>
        session
          ? {
              ...session,
              table: {
                ...session.table,
                members: session.table.members.map((m) => (m.id === updated.id ? updated : m)),
              },
            }
          : session,
      )
      onSaved()
    },
    onError: (error) => setProblem(apiErrorText(t, error)),
  })
  return (
    <FormDialog
      open
      title={t('easy.email.title', { name: member.name })}
      description={t('easy.email.intro')}
      submitLabel={t('easy.email.save')}
      busy={save.isPending}
      onSubmit={() => {
        setProblem(null)
        if (!emailSchema.safeParse(email.trim()).success) return setProblem(t('easy.email.invalid'))
        if (!consent) return setProblem(t('easy.email.consentRequired'))
        save.mutate()
      }}
      onCancel={onClose}
    >
      <label className="block">
        <span className="block text-lg font-semibold">{t('easy.email.label')}</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          maxLength={254}
          placeholder="nama@contoh.go.id"
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block min-h-12 w-full rounded-xl border border-line-strong bg-surface px-3 text-lg"
        />
      </label>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-line p-3 text-lg">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 size-6 shrink-0 cursor-pointer accent-brand-700"
        />
        <span>{t('easy.email.consent')}</span>
      </label>
      <Link
        to="/privasi"
        target="_blank"
        className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline hover:text-brand-800"
      >
        {t('easy.email.privacyLink')}
      </Link>
      <FormAlert message={problem} />
    </FormDialog>
  )
}

/** "Nama Saya Belum Ada": write it once, and it joins the table's names. */
function NewName({
  members,
  opened,
  onPick,
  onOffline,
}: {
  members: TableSessionMember[]
  /** Opened with its button: the keyboard goes straight to the field. */
  opened: boolean
  onPick: (member: TableSessionMember) => void
  onOffline: (name: string) => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const id = useId()
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: (value: string) => ds.addWorkshopMember(value),
    onSuccess: (session, value) => {
      queryClient.setQueryData(['workshop', 'session'], session)
      const member = memberNamed(session.table.members, value)
      if (member) onPick(member)
    },
    onError: (error, value) => {
      // No connection: answers wait on this device anyway, so nobody is kept from working.
      if (isRetryable(error)) onOffline(value)
      else setProblem(apiErrorText(t, error))
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = name.trim()
    setProblem(value ? null : t('easy.tester.nameRequired'))
    if (!value) return
    const known = memberNamed(members, value)
    if (known) onPick(known)
    else add.mutate(value)
  }
  return (
    <form onSubmit={submit} noValidate className="mt-4">
      <label htmlFor={id} className="block text-lg font-semibold">
        {t('easy.tester.newLabel')}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setProblem(null)
          }}
          maxLength={100}
          autoComplete="name"
          autoFocus={opened}
          placeholder={t('easy.tester.newExample')}
          aria-invalid={problem !== null || undefined}
          className={`min-h-14 w-full min-w-0 flex-1 rounded-xl border-2 bg-surface px-3 text-lg ${problem ? 'border-danger' : 'border-line-strong'}`}
        />
        <button
          type="submit"
          disabled={add.isPending}
          className="inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-2 text-lg font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
        >
          <Check aria-hidden="true" className="size-5" />
          {t('easy.tester.use')}
        </button>
      </div>
      <FormAlert message={problem} />
    </form>
  )
}

/**
 * Who is answering on this device. Nobody signs in at a table, so every answer carries a name
 * (ADR 0033): tap yours, or write it when it is not there yet. A name without an e-mail asks
 * for it once before it is chosen, so the team can reach the person (ADR 0021).
 */
function WhoAnswers({
  members,
  tester,
  labelledBy,
}: {
  members: TableSessionMember[]
  tester: Tester
  labelledBy: string
}) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState<TableSessionMember | null>(null)
  const [writing, setWriting] = useState(false)
  const pick = (member: TableSessionMember) => {
    if (member.needs_email) return setAsking(member)
    tester.choose(member.name)
    setWriting(false)
  }
  return (
    <>
      {/* A name written without a connection, or taken off the list since: still the one here. */}
      {tester.name && !memberNamed(members, tester.name) && (
        <div className="mt-3">
          <AnsweringAs tester={tester} />
        </div>
      )}
      {members.length > 0 && (
        // On a phone two equal columns; a name without a partner fills its row.
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <div role="radiogroup" aria-labelledby={labelledBy} className="contents">
            {members.map((member) => {
              const active = tester.name === member.name
              return (
                <button
                  key={member.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => (active ? tester.choose(null) : pick(member))}
                  className={`inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-lg font-semibold wrap-anywhere transition-colors max-sm:px-2.5 max-sm:last:odd:col-span-2 ${
                    active
                      ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
                      : 'border-line-strong bg-surface text-ink hover:bg-neutral-soft'
                  }`}
                >
                  {active && <Check aria-hidden="true" className="size-5" />}
                  {member.name}
                  {!active && member.needs_email && (
                    <span className="sr-only">({t('easy.email.needed')})</span>
                  )}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            aria-expanded={writing}
            onClick={() => setWriting((open) => !open)}
            className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong px-4 py-2 text-lg font-semibold text-brand-700 hover:bg-brand-50"
          >
            <Plus aria-hidden="true" className="size-5" />
            {t('easy.tester.notListed')}
          </button>
        </div>
      )}
      {(writing || (members.length === 0 && !tester.name)) && (
        <NewName
          members={members}
          opened={writing}
          onPick={pick}
          onOffline={(name) => {
            tester.choose(name)
            setWriting(false)
          }}
        />
      )}
      {asking && (
        <EmailDialog
          member={asking}
          onClose={() => setAsking(null)}
          onSaved={() => {
            tester.choose(asking.name)
            setAsking(null)
            setWriting(false)
          }}
        />
      )}
    </>
  )
}

/** The same question in front of an answer or report, until a name is chosen. */
export function AskName({ tester, missing }: { tester: Tester; missing?: boolean }) {
  const { t } = useTranslation()
  const title = useId()
  const session = useTableSession()
  return (
    <section
      aria-labelledby={title}
      className={`rounded-2xl border-2 bg-surface p-5 ${missing ? 'border-danger' : 'border-brand-200'}`}
    >
      <h2 id={title} className="text-lg font-semibold">
        {t('easy.tester.title')}
      </h2>
      <p className="text-ink-muted">{t('easy.tester.why')}</p>
      <WhoAnswers members={session.table.members} tester={tester} labelledBy={title} />
      {missing && (
        <p role="alert" className="mt-3 text-lg font-semibold text-danger">
          {t('easy.tester.chooseFirst')}
        </p>
      )}
    </section>
  )
}

/** "Mengisi sebagai Bu Sri", with one tap to hand the device to someone else. */
export function AnsweringAs({ tester }: { tester: Tester }) {
  const { t } = useTranslation()
  if (!tester.name) return null
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-2 text-center text-lg text-ink-muted">
      <span className="inline-flex items-start gap-2 text-left">
        <UserRound aria-hidden="true" className="mt-1 size-5" />
        {t('easy.tester.as', { name: tester.name })}
      </span>
      <button
        type="button"
        onClick={() => tester.choose(null)}
        className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-brand-700 underline hover:bg-brand-50"
      >
        {t('easy.tester.change')}
      </button>
    </p>
  )
}

/** Big name buttons: tap who is answering on this device; edit the table's members. */
export function TesterPicker({
  members,
  tester,
}: {
  members: TableSessionMember[]
  tester: Tester
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [activating, setActivating] = useState(false)
  const canActivate = members.some((m) => m.account === 'NOT_ACTIVATED')
  return (
    <section
      aria-labelledby="yang-mengisi"
      className="rounded-2xl border border-line bg-surface p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="yang-mengisi" className="flex items-center gap-2 text-lg font-semibold">
          <UserRound aria-hidden="true" className="size-5 text-brand-700" />
          {t('easy.tester.title')}
        </h2>
        {members.length > 0 && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="-mx-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            <Pencil aria-hidden="true" className="size-4" />
            {t('easy.tester.edit')}
          </button>
        )}
      </div>
      <p className="mt-1 text-ink-muted">{t('easy.tester.why')}</p>
      <WhoAnswers members={members} tester={tester} labelledBy="yang-mengisi" />
      {canActivate && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <p className="min-w-0 flex-1 text-sm text-ink-muted">{t('easy.activate.offer')}</p>
          <button
            type="button"
            onClick={() => setActivating(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 font-semibold text-brand-800 hover:bg-brand-100"
          >
            <KeyRound aria-hidden="true" className="size-5" />
            {t('easy.activate.open')}
          </button>
        </div>
      )}
      {editing && <MembersDialog members={members} onClose={() => setEditing(false)} />}
      {activating && <ActivateDialog members={members} onClose={() => setActivating(false)} />}
    </section>
  )
}
