import type { AdminProjectDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useCurrentUser } from '../../hooks/queries'
import { apiErrorText } from '../../lib/api-errors'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { TextField } from '../ui/Form'
import { useToast } from '../ui/toast-context'
import { ProjectFormDialog } from './ProjectFormDialog'

type ProjectRef = Pick<
  AdminProjectDto,
  'id' | 'project_code' | 'name' | 'description' | 'is_archived'
>

/**
 * "Hapus Proyek" (ADR 0028, Super Admin): everything in the project goes for good, so its code
 * is typed again first, and Archive is offered as the gentler way in the explanation.
 */
export function DeleteProjectButton({ project }: { project: ProjectRef }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const matches = typed.trim().toUpperCase() === project.project_code.toUpperCase()
  const remove = useMutation({
    mutationFn: () => ds.deleteAdminProject(project.id, typed.trim()),
    onSuccess: async () => {
      setOpen(false)
      toast.show(t('removal.project.done', { name: project.name }))
      navigate('/projects', { replace: true })
      queryClient.removeQueries({ queryKey: ['project', project.project_code] })
      await queryClient.invalidateQueries()
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <>
      <Button
        variant="ghost"
        icon={Trash2}
        onClick={() => {
          setTyped('')
          setOpen(true)
        }}
      >
        {t('removal.project.delete')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('removal.project.title', { name: project.name })}
        body={`${t('removal.project.body')} ${t('removal.irreversible')}`}
        confirmLabel={t('removal.project.confirm')}
        busy={remove.isPending}
        confirmDisabled={!matches}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-4">
          <TextField
            label={t('removal.project.typeLabel')}
            required
            value={typed}
            autoComplete="off"
            hint={t('removal.project.typeHint', { code: project.project_code })}
            error={typed.trim() && !matches ? t('removal.project.wrongCode') : undefined}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </>
  )
}

/**
 * The project's own buttons on its home page (ADR 0028): edit for the website's Admins and
 * Super Admins, archive or restore, and delete for a Super Admin.
 */
export function ProjectActions({ project }: { project: ProjectRef }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const me = useCurrentUser()
  const [editing, setEditing] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const toggle = useMutation({
    mutationFn: () => ds.updateAdminProject(project.id, { is_archived: !project.is_archived }),
    onSuccess: async () => {
      setArchiving(false)
      toast.show(t('pages.adminProjects.saved'))
      await queryClient.invalidateQueries()
    },
    onError: (error) => {
      setArchiving(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })
  if (!me.data?.system_role) return null
  return (
    <>
      <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
        {t('removal.project.edit')}
      </Button>
      {project.is_archived ? (
        <Button
          variant="ghost"
          icon={ArchiveRestore}
          loading={toggle.isPending}
          onClick={() => toggle.mutate()}
        >
          {t('pages.adminProjects.unarchive')}
        </Button>
      ) : (
        <Button variant="ghost" icon={Archive} onClick={() => setArchiving(true)}>
          {t('pages.adminProjects.archive')}
        </Button>
      )}
      {me.data.system_role === 'SUPER_ADMIN' && <DeleteProjectButton project={project} />}
      {editing && <ProjectFormDialog project={project} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={archiving}
        title={t('pages.adminProjects.archiveTitle', { code: project.project_code })}
        body={t('pages.adminProjects.archiveBody')}
        confirmLabel={t('pages.adminProjects.archive')}
        busy={toggle.isPending}
        onConfirm={() => toggle.mutate()}
        onCancel={() => setArchiving(false)}
      />
    </>
  )
}
