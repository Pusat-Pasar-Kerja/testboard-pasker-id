import type { DefectCommentDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { invalidateDefectData } from '../../hooks/queries'
import { apiErrorText } from '../../lib/api-errors'
import { formatDateTime, toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { FormAlert, TextArea } from '../ui/Form'
import { useToast } from '../ui/toast-context'

/**
 * One comment on a problem (ADR 0028): the writer corrects it in place, and the writer or the
 * people who manage the project delete it. A corrected comment says so.
 */
export function CommentItem({
  code,
  defectId,
  comment,
  canEdit,
  canDelete,
}: {
  code: string
  defectId: string
  comment: DefectCommentDto
  canEdit: boolean
  canDelete: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(comment.body)
  const [confirm, setConfirm] = useState(false)

  const save = useMutation({
    mutationFn: () => ds.updateDefectComment(code, defectId, comment.id, body.trim()),
    onSuccess: async () => {
      setEditing(false)
      toast.show(t('removal.comment.saved'))
      await invalidateDefectData(queryClient, code)
    },
  })
  const remove = useMutation({
    mutationFn: () => ds.deleteDefectComment(code, defectId, comment.id),
    onSuccess: async () => {
      setConfirm(false)
      toast.show(t('removal.comment.deleted'))
      await invalidateDefectData(queryClient, code)
    },
    onError: (error) => {
      setConfirm(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })

  return (
    <li className="flex gap-3">
      <MessageSquare aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-muted" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start gap-x-2">
          <p className="min-w-0 flex-1 text-sm">
            <strong className="font-semibold">
              {comment.author?.display_name ?? t('fields.none')}
            </strong>{' '}
            <span className="text-xs text-ink-muted">
              {formatDateTime(comment.created_at, locale)}
              {comment.edited_at && ` · ${t('removal.comment.edited')}`}
            </span>
          </p>
          {!editing && (canEdit || canDelete) && (
            <div className="-mt-1.5 flex shrink-0 gap-1">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setBody(comment.body)
                    setEditing(true)
                  }}
                  aria-label={t('removal.comment.edit')}
                  title={t('removal.comment.edit')}
                  className="inline-flex size-9 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-50"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => setConfirm(true)}
                  aria-label={t('removal.comment.delete')}
                  title={t('removal.comment.delete')}
                  className="inline-flex size-9 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
          )}
        </div>
        {editing ? (
          <div className="mt-2 space-y-2">
            <TextArea
              label={t('removal.comment.edit')}
              required
              rows={3}
              maxLength={20000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <FormAlert message={save.isError ? apiErrorText(t, save.error) : null} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setEditing(false)}
                disabled={save.isPending}
              >
                {t('actions.cancel')}
              </Button>
              <Button
                loading={save.isPending}
                disabled={!body.trim()}
                onClick={() => save.mutate()}
              >
                {t('actions.save')}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-sm break-words whitespace-pre-line">{comment.body}</p>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        title={t('removal.comment.deleteTitle')}
        body={`${t('removal.comment.deleteBody')} ${t('removal.irreversible')}`}
        confirmLabel={t('removal.comment.delete')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirm(false)}
      />
    </li>
  )
}
