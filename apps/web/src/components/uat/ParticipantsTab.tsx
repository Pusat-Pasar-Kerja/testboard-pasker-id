import {
  BULK_DELETE_PERMISSIONS,
  BULK_UPDATE_PERMISSIONS,
  uatParticipantsAddSchema,
  type UatDetailDto,
  type UatParticipantDto,
} from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCan } from '../../hooks/permissions'
import { invalidateStructure, useUatParticipants } from '../../hooks/structure-queries'
import { useRowSelection } from '../../hooks/use-row-selection'
import { useWorkshopTables } from '../../hooks/workshop-queries'
import { apiErrorText } from '../../lib/api-errors'
import { groupLabel, parsePeople } from '../../lib/uat'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'
import { ActivationLinkDialog } from '../members/ActivationLinkDialog'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { FormAlert, SelectField, TextArea, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { Section } from '../ui/Section'
import { SelectAllRow, SelectBox } from '../ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { useToast } from '../ui/toast-context'

const NO_GROUP = ''
/**
 * "Tanpa Kelompok" in Ubah Sekaligus. The bar's choice is empty until something is chosen,
 * so "no group" needs a value of its own; ids are digits, so it cannot meet a real group.
 */
const NO_GROUP_CHOICE = 'none'

/** An address with too little room breaks before its @, so both halves stay readable. */
function EmailAddress({ value }: { value: string }) {
  const at = value.lastIndexOf('@')
  return (
    <span className="min-w-0 wrap-anywhere">
      {value.slice(0, at)}
      <wbr />
      {value.slice(at)}
    </span>
  )
}

function AddPeople({
  code,
  uat,
  groups,
}: {
  code: string
  uat: UatDetailDto
  groups: { id: string; label: string }[]
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [groupId, setGroupId] = useState(NO_GROUP)
  const [error, setError] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: (people: { name: string; email: string | null; group_id?: string | null }[]) =>
      ds.addUatParticipants(code, uat.id, { people }),
    onSuccess: async (_saved, people) => {
      setText('')
      await invalidateStructure(queryClient, code)
      toast.show(t('uat.people.added', { count: people.length }))
    },
    onError: (e) => setError(apiErrorText(t, e)),
  })
  const submit = () => {
    setError(null)
    const people = parsePeople(text).map((p) => ({
      ...p,
      ...(groupId ? { group_id: groupId } : {}),
    }))
    if (people.length === 0) {
      setError(t('uat.people.empty'))
      return
    }
    const parsed = uatParticipantsAddSchema.safeParse({ people })
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const row = typeof issue?.path[1] === 'number' ? issue.path[1] + 1 : null
      setError(
        issue?.message === 'DUPLICATE_NAME' || issue?.message === 'DUPLICATE_EMAIL'
          ? t('uat.people.duplicate', { row })
          : t('uat.people.invalidRow', { row }),
      )
      return
    }
    add.mutate(people)
  }
  return (
    <Section title={t('uat.people.addTitle')} description={t('uat.people.addHint')}>
      <div className="space-y-4">
        <TextArea
          label={t('uat.people.list')}
          required
          rows={5}
          value={text}
          placeholder={t('uat.people.listPlaceholder')}
          hint={t('uat.people.listHint')}
          onChange={(e) => setText(e.target.value)}
        />
        {groups.length > 0 && (
          <SelectField
            label={t('uat.people.intoGroup')}
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            options={[
              { value: NO_GROUP, label: t('uat.people.noGroup') },
              ...groups.map((g) => ({ value: g.id, label: g.label })),
            ]}
          />
        )}
        <FormAlert message={error} />
        <Button icon={UserPlus} loading={add.isPending} onClick={submit}>
          {t('uat.people.add')}
        </Button>
      </div>
    </Section>
  )
}

/**
 * "Ubah" on one person of a UAT (ADR 0028): the name (for someone without an account; an
 * account's name is the account's) and the group.
 */
function EditParticipantDialog({
  code,
  uat,
  person,
  groups,
  onClose,
}: {
  code: string
  uat: UatDetailDto
  person: UatParticipantDto
  groups: { id: string; label: string }[]
  onClose: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [name, setName] = useState(person.name)
  const [groupId, setGroupId] = useState(person.group?.id ?? NO_GROUP)
  const [error, setError] = useState<string>()
  const hasAccount = Boolean(person.user_id)
  const save = useMutation({
    mutationFn: () =>
      ds.updateUatParticipant(code, uat.id, person.id, {
        ...(hasAccount || name.trim() === person.name ? {} : { name: name.trim() }),
        group_id: groupId || null,
      }),
    onSuccess: async (saved) => {
      await invalidateStructure(queryClient, code)
      toast.show(t('removal.participant.saved', { name: saved.name }))
      onClose()
    },
  })
  return (
    <FormDialog
      open
      title={t('removal.participant.editTitle', { name: person.name })}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={() => {
        if (!hasAccount && !name.trim()) {
          setError(t('form.required'))
          return
        }
        save.mutate()
      }}
      onCancel={onClose}
    >
      <TextField
        label={t('fields.name')}
        required
        value={name}
        maxLength={100}
        disabled={hasAccount}
        hint={hasAccount ? t('removal.participant.accountNote') : undefined}
        onChange={(e) => {
          setName(e.target.value)
          setError(undefined)
        }}
        error={error}
      />
      <SelectField
        label={t('removal.participant.group')}
        value={groupId}
        onChange={(e) => setGroupId(e.target.value)}
        options={[
          { value: NO_GROUP, label: t('uat.people.noGroup') },
          ...groups.map((g) => ({ value: g.id, label: g.label })),
        ]}
      />
      <FormAlert message={save.isError ? apiErrorText(t, save.error) : null} />
    </FormDialog>
  )
}

/**
 * Pengguna UAT (ADR 0019): the people who test in this UAT, each optionally in a group
 * (kelompok) with a table number. Someone with an e-mail gets an account and finds this UAT
 * under "UAT saya"; someone without one works with the group's card. Several people can be
 * moved to a group or taken out of the UAT at once (ADR 0032).
 */
export function ParticipantsTab({ code, uat }: { code: string; uat: UatDetailDto }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const can = useCan(code)
  const people = useUatParticipants(code, uat.id)
  const tables = useWorkshopTables(code, uat.id)
  const groups = (tables.data ?? []).map((g) => ({ id: g.id, label: groupLabel(t, g) }))
  const [removing, setRemoving] = useState<UatParticipantDto | null>(null)
  const [editing, setEditing] = useState<UatParticipantDto | null>(null)
  const [activation, setActivation] = useState<UatParticipantDto | null>(null)
  // The same permissions the server asks for. Without any group, "Kelompok" could only say
  // "Tanpa Kelompok", where everyone already is, so only taking people out is offered.
  const canMove = can(BULK_UPDATE_PERMISSIONS.participants) && groups.length > 0
  const canRemove = can(BULK_DELETE_PERMISSIONS.participants)
  // Checkboxes only where at least one of the two can be used.
  const bulk = canMove || canRemove
  const picked = useRowSelection<UatParticipantDto>(
    people.data ?? [],
    (person) => person.id,
    { row: (person) => t('bulk.selectRow', { code: person.name }), all: t('bulk.selectAll') },
    `${code}|${uat.id}`,
  )

  const move = useMutation({
    mutationFn: (input: { person: UatParticipantDto; group_id: string | null }) =>
      ds.updateUatParticipant(code, uat.id, input.person.id, { group_id: input.group_id }),
    onSuccess: async (saved) => {
      await invalidateStructure(queryClient, code)
      toast.show(
        saved.group
          ? t('uat.people.moved', { name: saved.name, group: groupLabel(t, saved.group) })
          : t('uat.people.ungrouped', { name: saved.name }),
      )
    },
    onError: (e) => toast.show(apiErrorText(t, e), 'error'),
  })
  const remove = useMutation({
    mutationFn: (person: UatParticipantDto) => ds.removeUatParticipant(code, uat.id, person.id),
    onSuccess: async (_r, person) => {
      setRemoving(null)
      await invalidateStructure(queryClient, code)
      toast.show(t('uat.people.removed', { name: person.name }))
    },
    onError: (e) => {
      setRemoving(null)
      toast.show(apiErrorText(t, e), 'error')
    },
  })

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Section
        title={t('uat.people.title', { count: people.data?.length ?? 0 })}
        description={t('uat.people.intro')}
      >
        {/* Mounted whatever the list shows, so the report stays after the last person left. */}
        {bulk && (
          <BulkTools
            noun="participants"
            ids={picked.ids}
            onClear={picked.clear}
            onChanged={() => invalidateStructure(queryClient, code)}
            edit={
              canMove
                ? {
                    fields: [
                      {
                        key: 'group_id',
                        label: t('bulk.editFields.group'),
                        options: [
                          // The same words as each person's own group choice.
                          { value: NO_GROUP_CHOICE, label: t('uat.people.noGroup') },
                          ...groups.map((g) => ({ value: g.id, label: g.label })),
                        ],
                      },
                    ],
                    run: (ids, _field, value) =>
                      ds.bulkUpdate(code, 'participants', {
                        ids,
                        changes: { group_id: value === NO_GROUP_CHOICE ? null : value },
                        options: { uat_id: uat.id },
                      }),
                  }
                : undefined
            }
            remove={
              canRemove
                ? {
                    run: (ids, dryRun) =>
                      ds.bulkDelete(code, 'participants', {
                        ids,
                        dry_run: dryRun,
                        options: { uat_id: uat.id },
                      }),
                  }
                : undefined
            }
          />
        )}
        {people.isPending && <LoadingState rows={4} />}
        {people.isError && (
          <ErrorState error={people.error} onRetry={() => void people.refetch()} />
        )}
        {people.isSuccess && people.data.length === 0 && (
          <EmptyState description={t('uat.people.none')} />
        )}
        {people.isSuccess && people.data.length > 0 && (
          <>
            {bulk && <SelectAllRow selection={picked.selection} />}
            {/* Sized by the room this column really has (it shares the width with the side
                panel from xl up): one line per person only when the name keeps almost 12rem
                beside the group and the buttons; otherwise the group and the buttons go under
                it. Every row has the same two buttons, so the columns line up. */}
            <ul className="@container divide-y divide-line" aria-label={t('uat.people.listLabel')}>
              {people.data.map((person) => {
                const ticked = bulk && picked.selection.isSelected(person)
                return (
                  <li key={person.id} className="py-1.5">
                    {/* The highlight of a ticked person reaches into the card's padding, so the
                        text stays where it was and the dividers keep their length. */}
                    <div
                      className={`-mx-2 grid items-start gap-3 rounded-lg px-2 py-1.5 @min-[44rem]:items-center ${
                        bulk
                          ? 'grid-cols-[auto_minmax(0,1fr)] @min-[44rem]:grid-cols-[auto_minmax(0,1fr)_13.75rem_auto]'
                          : 'grid-cols-[minmax(0,1fr)] @min-[44rem]:grid-cols-[minmax(0,1fr)_13.75rem_auto]'
                      } ${ticked ? 'bg-brand-50/70' : ''}`}
                    >
                      {bulk && (
                        <SelectBox
                          checked={ticked}
                          onChange={() => picked.selection.onToggle(person)}
                          label={t('bulk.selectRow', { code: person.name })}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold break-words">{person.name}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
                          {person.email ? (
                            <EmailAddress value={person.email} />
                          ) : person.contact_email ? (
                            // Typed by the person at their table: a contact, not an account.
                            <>
                              <EmailAddress value={person.contact_email} />
                              <Badge tone="muted" label={t('uat.people.typedAtTable')} />
                            </>
                          ) : (
                            t('uat.people.noEmail')
                          )}
                          {person.account === 'ACTIVE' && (
                            <Badge tone="success" label={t('workshop.tables.accountActive')} />
                          )}
                          {person.account === 'NOT_ACTIVATED' && (
                            <Badge tone="warning" label={t('uat.people.notActivated')} />
                          )}
                          {person.account === 'NOT_ACTIVATED' && person.user_id && (
                            <button
                              type="button"
                              onClick={() => setActivation(person)}
                              className="-my-1 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                            >
                              <KeyRound aria-hidden="true" className="size-4" />
                              {t('workshop.tables.activationLink')}
                            </button>
                          )}
                        </div>
                      </div>
                      {/* One block under the name (beside the checkbox column); on one line
                          it dissolves into the row's own columns. */}
                      <div
                        className={`flex flex-wrap items-center gap-3 @min-[44rem]:contents ${
                          bulk ? 'col-start-2' : ''
                        }`}
                      >
                        <label className="sr-only" htmlFor={`group-${person.id}`}>
                          {t('uat.people.groupOf', { name: person.name })}
                        </label>
                        <select
                          id={`group-${person.id}`}
                          className="min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm @md:w-56 @min-[44rem]:w-full"
                          value={person.group?.id ?? NO_GROUP}
                          disabled={move.isPending}
                          onChange={(e) =>
                            move.mutate({ person, group_id: e.target.value || null })
                          }
                        >
                          <option value={NO_GROUP}>{t('uat.people.noGroup')}</option>
                          {groups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            icon={Pencil}
                            aria-label={t('removal.participant.edit', { name: person.name })}
                            onClick={() => setEditing(person)}
                          >
                            <span className="sr-only sm:not-sr-only">{t('actions.edit')}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            icon={Trash2}
                            aria-label={t('uat.people.remove', { name: person.name })}
                            onClick={() => setRemoving(person)}
                          >
                            <span className="sr-only sm:not-sr-only">{t('actions.remove')}</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Section>
      <div className="xl:sticky xl:top-20 xl:self-start">
        <AddPeople code={code} uat={uat} groups={groups} />
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={removing ? t('uat.people.removeTitle', { name: removing.name }) : ''}
        body={t('uat.people.removeBody')}
        confirmLabel={t('actions.remove')}
        busy={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
        onCancel={() => setRemoving(null)}
      />
      {editing && (
        <EditParticipantDialog
          code={code}
          uat={uat}
          person={editing}
          groups={groups}
          onClose={() => setEditing(null)}
        />
      )}
      {activation?.user_id && (
        <ActivationLinkDialog
          code={code}
          userId={activation.user_id}
          name={activation.name}
          onClose={() => setActivation(null)}
        />
      )}
    </div>
  )
}
