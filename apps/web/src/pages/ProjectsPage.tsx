import type { ProjectSummary } from '@testboard/shared'
import {
  ArrowRight,
  BookOpen,
  Bug,
  ClipboardCheck,
  FolderKanban,
  FolderPlus,
  ListChecks,
  PlayCircle,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ProjectBulkTools } from '../components/admin/ProjectBulkTools'
import { ProjectFormDialog } from '../components/admin/ProjectFormDialog'
import { Badge } from '../components/ui/Badge'
import { PASTEL_CHIP, pastelFor } from '../components/ui/pastel'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectAllRow, SelectBox } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useCurrentUser, useProjects } from '../hooks/queries'
import { projectPath } from '../hooks/route-state'
import { useRowSelection } from '../hooks/use-row-selection'

export function ProjectsPage() {
  const { t } = useTranslation()
  const projects = useProjects()
  const me = useCurrentUser()
  // Admin and Super Admin create projects (ADR 0017), and archive them, so they also get the
  // checkboxes for bulk actions (ADR 0032); a User's list has none.
  const canCreate = Boolean(me.data?.system_role)
  const [creating, setCreating] = useState(false)
  const picked = useRowSelection<ProjectSummary>(
    projects.data ?? [],
    (project) => project.id,
    {
      row: (project) => t('bulk.selectRow', { code: project.project_code }),
      all: t('bulk.selectAll'),
    },
    // The list has no filter: the selection lasts until it is used or cleared.
    'projects',
  )
  const createButton = canCreate ? (
    <Button icon={FolderPlus} onClick={() => setCreating(true)}>
      {t('pages.projects.create')}
    </Button>
  ) : undefined

  return (
    <>
      <PageHeader
        title={t('pages.projects.title')}
        subtitle={t('pages.projects.subtitle')}
        actions={createButton}
      />
      {me.data && (
        <section className="mb-6 flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-brand-50 via-surface to-teal-50 p-5 ring-1 ring-brand-100 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase">
              {me.data.system_role
                ? t('pages.projects.signedInAs', {
                    role: t(`codes.systemRole.${me.data.system_role}`),
                  })
                : t('pages.projects.signedInAs', { role: t('codes.systemRole.NONE') })}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-brand-800">
              {t('pages.projects.welcome', { name: me.data.display_name })}
            </h2>
            <p className="mt-1 text-ink-muted">
              {me.data.system_role
                ? t('pages.projects.welcomeAdmin')
                : t('pages.projects.welcomeUser')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/tugas"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800"
            >
              <ClipboardCheck aria-hidden="true" className="size-5" />
              {t('nav.myTasks')}
            </Link>
            <Link
              to="/panduan"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 font-semibold hover:bg-brand-50"
            >
              <BookOpen aria-hidden="true" className="size-5" />
              {t('nav.guide')}
            </Link>
          </div>
        </section>
      )}
      {projects.isPending && <LoadingState rows={3} />}
      {projects.isError && (
        <ErrorState error={projects.error} onRetry={() => void projects.refetch()} />
      )}
      {projects.isSuccess &&
        projects.data.length === 0 &&
        (canCreate ? (
          <EmptyState
            title={t('pages.projects.emptyAdminTitle')}
            description={t('pages.projects.emptyAdmin')}
            action={createButton}
          />
        ) : (
          <EmptyState description={t('pages.projects.empty')} />
        ))}
      {/* Outside the list, so the report stays even when the last projects were deleted. */}
      {canCreate && <ProjectBulkTools selected={picked.rows} onClear={picked.clear} />}
      {projects.isSuccess && projects.data.length > 0 && (
        <>
          {canCreate && <SelectAllRow selection={picked.selection} />}
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.data.map((project) => {
              const ticked = canCreate && picked.selection.isSelected(project)
              return (
                // The name's link covers the whole card (after:inset-0), so the card opens as
                // before while the checkbox above the link stays its own control.
                <li
                  key={project.project_code}
                  className={`group relative flex flex-col gap-3 rounded-2xl p-5 transition-transform focus-within:ring-2 focus-within:ring-brand-500 hover:-translate-y-0.5 hover:shadow-lg ${
                    ticked
                      ? 'border border-brand-500 bg-brand-50/40 shadow-sm ring-1 ring-brand-500'
                      : 'card-pasker'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${PASTEL_CHIP[pastelFor(project.project_code)]}`}
                    >
                      <FolderKanban aria-hidden="true" className="size-6" />
                    </span>
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex flex-wrap justify-end gap-1">
                        {project.is_archived && (
                          <Badge tone="muted" label={t('pages.projects.archived')} />
                        )}
                        <span className="rounded-full bg-neutral-soft px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                          {project.project_code}
                        </span>
                      </span>
                      {canCreate && (
                        <div className="relative z-10">
                          <SelectBox
                            checked={ticked}
                            onChange={() => picked.selection.onToggle(project)}
                            label={t('bulk.selectRow', { code: project.project_code })}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <h2 className="text-lg leading-snug font-bold text-brand-800">
                    <Link
                      to={projectPath(project.project_code)}
                      className="after:absolute after:inset-0 after:rounded-2xl focus:outline-none"
                    >
                      {project.name}
                    </Link>
                  </h2>
                  {project.description && (
                    <p className="line-clamp-2 text-sm text-ink-muted">{project.description}</p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm text-ink-muted">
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
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                    <span className="text-ink-muted">
                      {project.role_code === 'ADMIN' || project.role_code === 'QA_LEAD'
                        ? t('pages.projects.youManage')
                        : t('pages.projects.yourRole', {
                            role: t(`codes.role.${project.role_code}`),
                          })}
                    </span>
                    {/* A cue only: the name above is the link a screen reader announces. */}
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1 font-semibold text-brand-700 group-hover:underline"
                    >
                      {t('pages.projects.open')}
                      <ArrowRight className="size-4" />
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {creating && <ProjectFormDialog onClose={() => setCreating(false)} />}
    </>
  )
}
