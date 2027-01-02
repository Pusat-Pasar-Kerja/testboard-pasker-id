import type { AdminProjectDto } from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  Bug,
  FolderPlus,
  ListChecks,
  Pencil,
  PlayCircle,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { DeleteProjectButton } from '../components/admin/ProjectActions'
import { ProjectBulkTools } from '../components/admin/ProjectBulkTools'
import { ProjectFormDialog } from '../components/admin/ProjectFormDialog'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/Dialog'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectAllRow, SelectBox } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useToast } from '../components/ui/toast-context'
import { useAdminProjects, useCurrentUser } from '../hooks/queries'
import { projectPath } from '../hooks/route-state'
import { useRowSelection } from '../hooks/use-row-selection'
import { apiErrorText } from '../lib/api-errors'
import { formatDate, toLocale } from '../lib/format'
import { useDataSource } from '../services/use-data-source'
import { NotFoundPage } from './NotFoundPage'

function ProjectCard({
  project,
  onEdit,
  select,
}: {
  project: AdminProjectDto
  onEdit: (project: AdminProjectDto) => void
  /** The checkbox for bulk actions (ADR 0032). */
  select: { checked: boolean; onChange: () => void; label: string }
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const toast = useToast()
  const me = useCurrentUser()
  const isSuperAdmin = me.data?.system_role === 'SUPER_ADMIN'
  const [confirm, setConfirm] = useState(false)
  const toggle = useMutation({
    mutationFn: () => ds.updateAdminProject(project.id, { is_archived: !project.is_archived }),
    onSuccess: async (saved) => {
      setConfirm(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-projects'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
        queryClient.invalidateQueries({ queryKey: ['project', project.project_code] }),
      ])
      toast.show(
        t(
          saved.is_archived
            ? 'pages.adminProjects.archivedToast'
            : 'pages.adminProjects.restoredToast',
          { code: saved.project_code },
        ),
      )
    },
    onError: (error) => {
      setConfirm(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })

  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border p-5 shadow-xs ${
        select.checked
          ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500'
          : 'border-line bg-surface'
      }`}
    >
      {/* The name wraps rather than the checkbox, so the box keeps to the top-right corner. */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-brand-700">
            {project.project_code}
          </p>
          <p className="text-lg leading-snug font-semibold break-words">{project.name}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge
            tone={project.is_archived ? 'muted' : 'success'}
            label={
              project.is_archived ? t('pages.projects.archived') : t('pages.adminProjects.active')
            }
          />
          <SelectBox {...select} />
        </div>
      </div>
      {project.description && (
        <p className="text-sm break-words text-ink-muted">{project.description}</p>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <ListChecks aria-hidden="true" className="size-4" />
          {t('pages.projects.cases', { count: project.counts.test_cases })}
        </span>
        <span className="inline-flex items-center gap-1">
          <PlayCircle aria-hidden="true" className="size-4" />
          {t('pages.projects.runs', { count: project.counts.runs })}
        </span>
        <span className="inline-flex items-center gap-1">
          <Bug aria-hidden="true" className="size-4" />
          {t('pages.projects.openBugs', { count: project.counts.open_defects })}
        </span>
        <span className="inline-flex items-center gap-1">
          <Users aria-hidden="true" className="size-4" />
          {t('pages.adminProjects.members', { count: project.member_count })}
        </span>
      </p>
      <p className="text-xs text-ink-muted">
        {project.created_by
          ? t('pages.adminProjects.createdBy', {
              date: formatDate(project.created_at, locale),
              name: project.created_by.display_name,
            })
          : t('pages.adminProjects.createdAt', { date: formatDate(project.created_at, locale) })}
      </p>
      {/* Two by two, in the order of the project's own page; deleting comes last. */}
      <div className="even-buttons mt-auto grid grid-cols-2 gap-2 pt-1 *:px-2.5 *:odd:last:col-span-2">
        <Link
          to={projectPath(project.project_code)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
        >
          {t('pages.adminProjects.open')}
        </Link>
        <Button variant="secondary" icon={Pencil} onClick={() => onEdit(project)}>
          {t('pages.adminProjects.edit')}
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
          <Button variant="ghost" icon={Archive} onClick={() => setConfirm(true)}>
            {t('pages.adminProjects.archive')}
          </Button>
        )}
        {isSuperAdmin && <DeleteProjectButton project={project} />}
      </div>
      <ConfirmDialog
        open={confirm}
        title={t('pages.adminProjects.archiveTitle', { code: project.project_code })}
        body={t('pages.adminProjects.archiveBody')}
        confirmLabel={t('pages.adminProjects.archive')}
        busy={toggle.isPending}
        onConfirm={() => toggle.mutate()}
        onCancel={() => setConfirm(false)}
      />
    </li>
  )
}

export function AdminProjectsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  // Admin and Super Admin manage every project (ADR 0017).
  const isAdmin = Boolean(me.data?.system_role)
  const projects = useAdminProjects(isAdmin)
  const [dialog, setDialog] = useState<{ project?: AdminProjectDto } | null>(null)
  // Every Admin may archive, so every Admin gets the checkboxes (ADR 0032). The list has no
  // filter, so the selection lasts until it is used or cleared.
  const picked = useRowSelection<AdminProjectDto>(
    projects.data ?? [],
    (project) => project.id,
    {
      row: (project) => t('bulk.selectRow', { code: project.project_code }),
      all: t('bulk.selectAll'),
    },
    'admin-projects',
  )

  if (!isAdmin) return <NotFoundPage reason="item" />
  const createButton = (
    <Button icon={FolderPlus} onClick={() => setDialog({})}>
      {t('pages.adminProjects.create')}
    </Button>
  )
  return (
    <>
      <PageHeader
        title={t('pages.adminProjects.title')}
        subtitle={t('pages.adminProjects.subtitle')}
        actions={createButton}
      />
      {projects.isPending && <LoadingState rows={3} />}
      {projects.isError && (
        <ErrorState error={projects.error} onRetry={() => void projects.refetch()} />
      )}
      {projects.isSuccess && projects.data.length === 0 && (
        <EmptyState description={t('pages.adminProjects.empty')} action={createButton} />
      )}
      {/* Outside the list, so the report stays even when the last projects were deleted. */}
      <ProjectBulkTools selected={picked.rows} onClear={picked.clear} />
      {projects.isSuccess && projects.data.length > 0 && (
        <>
          <SelectAllRow selection={picked.selection} />
          {/* Three columns only when two buttons fit side by side in a card, whatever the screen
              and the page's zoom. */}
          <div className="@container">
            <ul className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @min-[60rem]:grid-cols-3">
              {projects.data.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onEdit={(selected) => setDialog({ project: selected })}
                  select={{
                    checked: picked.selection.isSelected(project),
                    onChange: () => picked.selection.onToggle(project),
                    label: t('bulk.selectRow', { code: project.project_code }),
                  }}
                />
              ))}
            </ul>
          </div>
        </>
      )}
      {dialog && <ProjectFormDialog project={dialog.project} onClose={() => setDialog(null)} />}
    </>
  )
}
