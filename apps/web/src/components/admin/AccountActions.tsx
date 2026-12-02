import { emailSchema, type AdminUserDto } from '@testboard/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorText } from '../../lib/api-errors'
import { ApiClientError } from '../../services/api-client'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { FormAlert, TextField } from '../ui/Form'
import { FormDialog } from '../ui/FormDialog'
import { useToast } from '../ui/toast-context'

/** "Ubah" on an account (ADR 0028, Super Admin): its name and sign-in e-mail. */
function EditAccountDialog({ user, onClose }: { user: AdminUserDto; onClose: () => void }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [name, setName] = useState(user.display_name)
  const [email, setEmail] = useState(user.email)
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({})
  const save = useMutation({
    mutationFn: () =>
      ds.updateUser(user.id, {
        display_name: name.trim(),
        ...(user.is_permanent || email.trim().toLowerCase() === user.email
          ? {}
          : { email: email.trim() }),
      }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      toast.show(t('removal.account.saved', { name: saved.display_name }))
      onClose()
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.status === 409) {
        setErrors({ email: t('errors.server.emailUsed') })
      }
    },
  })
  return (
    <FormDialog
      open
      title={t('removal.account.editTitle', { name: user.display_name })}
      submitLabel={t('actions.save')}
      busy={save.isPending}
      onSubmit={() => {
        const next: typeof errors = {}
        if (!name.trim()) next.name = t('form.required')
        if (!emailSchema.safeParse(email.trim()).success) next.email = t('reporter.invalidEmail')
        setErrors(next)
        if (!next.name && !next.email) save.mutate()
      }}
      onCancel={onClose}
    >
      <TextField
        label={t('fields.name')}
        required
        value={name}
        maxLength={200}
        onChange={(e) => {
          setName(e.target.value)
          setErrors((x) => ({ ...x, name: undefined }))
        }}
        error={errors.name}
      />
      <TextField
        label={t('fields.email')}
        required
        type="email"
        value={email}
        maxLength={254}
        disabled={user.is_permanent}
        hint={user.is_permanent ? t('removal.account.permanentEmail') : undefined}
        onChange={(e) => {
          setEmail(e.target.value)
          setErrors((x) => ({ ...x, email: undefined }))
        }}
        error={errors.email}
      />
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

/**
 * "Ubah" and "Hapus" on one account (ADR 0028). An account that never worked goes completely;
 * one that did keeps its name on that work but leaves every project and UAT, cannot sign in
 * again and frees its e-mail. The dialog says which, from what the account has done.
 */
export function AccountActions({ user, isMe }: { user: AdminUserDto; isMe: boolean }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const history = useQuery({
    queryKey: ['admin-user-history', user.id],
    queryFn: () => ds.getUserHistory(user.id),
    enabled: deleting,
    staleTime: 0,
  })
  const remove = useMutation({
    mutationFn: () => ds.deleteUser(user.id),
    onSuccess: async () => {
      setDeleting(false)
      toast.show(t('removal.account.done', { name: user.display_name }))
      await queryClient.invalidateQueries()
    },
    onError: (error) => {
      setDeleting(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })
  const h = history.data
  return (
    <>
      <Button variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>
        {t('removal.account.edit')}
      </Button>
      <Button
        variant="ghost"
        icon={Trash2}
        disabled={isMe || user.is_permanent}
        onClick={() => setDeleting(true)}
      >
        {t('removal.account.delete')}
      </Button>
      {editing && <EditAccountDialog user={user} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={deleting}
        title={t('removal.account.title', { name: user.display_name })}
        confirmLabel={t('removal.account.confirm')}
        busy={remove.isPending}
        confirmDisabled={!h}
        onConfirm={() => remove.mutate()}
        onCancel={() => setDeleting(false)}
      >
        <div className="mt-2 space-y-2 text-sm text-ink-muted">
          {!h ? (
            <p role="status">
              {history.isError ? apiErrorText(t, history.error) : t('removal.checking')}
            </p>
          ) : (
            <p>
              {h.removable
                ? t('removal.account.removableBody')
                : t('removal.account.retireBody', {
                    results: h.results,
                    problems: h.problems,
                    comments: h.comments,
                    scenarios: h.scenarios,
                  })}
            </p>
          )}
          {h && <p>{t('removal.irreversible')}</p>}
        </div>
      </ConfirmDialog>
    </>
  )
}
