import type { BulkDeleteResult } from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../../hooks/queries'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'

/**
 * Bulk actions on a project list (ADR 0032), the same on Semua Proyek and in Administrasi.
 * Ubah Sekaligus archives or reactivates, like the Arsipkan button of each project (website
 * Admins and the Super Admin). Hapus Sekaligus belongs to the Super Admin, like Hapus Proyek,
 * and asks for the number of selected projects to be typed instead of every code.
 */
export function ProjectBulkTools({
  selected,
  onClear,
}: {
  /** The ticked projects: their ids go to the server, their codes name the caches to drop. */
  selected: { id: string; project_code: string }[]
  onClear: () => void
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const me = useCurrentUser()
  const ids = selected.map((project) => project.id)

  // Like Hapus Proyek: a deleted project's cached page goes at once, so nothing of it can show
  // again, not even under the same code given to a new project.
  const forget = (part: string[], result: BulkDeleteResult) => {
    const skipped = new Set(result.skipped.map((item) => item.id))
    for (const project of selected) {
      if (part.includes(project.id) && !skipped.has(project.id)) {
        queryClient.removeQueries({ queryKey: ['project', project.project_code] })
      }
    }
  }

  return (
    <BulkTools
      noun="projects"
      ids={ids}
      onClear={onClear}
      // Archiving or deleting a project shows on many pages, so everything is refreshed, as
      // the project's own Arsipkan and Hapus Proyek do.
      onChanged={() => queryClient.invalidateQueries()}
      edit={{
        fields: [
          {
            key: 'is_archived',
            label: t('bulk.editFields.archive'),
            // The words of the project's own buttons, and its question before archiving.
            options: [
              { value: 'true', label: t('pages.adminProjects.archive') },
              { value: 'false', label: t('pages.adminProjects.unarchive') },
            ],
            confirm: (value, count) =>
              value === 'true'
                ? {
                    title: t('bulk.confirmEdit.archiveProjects.title', { count }),
                    body: t('bulk.confirmEdit.archiveProjects.body'),
                    action: t('bulk.confirmEdit.archiveProjects.action'),
                  }
                : null,
          },
        ],
        run: (part, _field, value) =>
          ds.adminBulkUpdate('projects', {
            ids: part,
            changes: { is_archived: value === 'true' },
          }),
      }}
      remove={
        me.data?.system_role === 'SUPER_ADMIN'
          ? {
              needsCount: true,
              run: async (part, dryRun, confirmCount) => {
                const result = await ds.adminBulkDelete('projects', {
                  ids: part,
                  dry_run: dryRun,
                  // The number the Super Admin typed: the dialog lets the delete go only once
                  // it matches the selection, and the server refuses a smaller one.
                  options: { confirm_count: confirmCount },
                })
                if (!dryRun) forget(part, result)
                return result
              },
            }
          : undefined
      }
    />
  )
}
