import {
  BULK_DELETE_PERMISSIONS,
  BULK_UPDATE_PERMISSIONS,
  RUN_STATUSES,
  type RunStatus,
  type UatSummaryDto,
} from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BulkTools } from '../components/bulk/BulkTools'
import { UatCard } from '../components/uat/UatCard'
import { ButtonLink } from '../components/ui/Button'
import { ChipFilter } from '../components/ui/ChipFilter'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectAllRow } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { useUats } from '../hooks/structure-queries'
import { useRowSelection } from '../hooks/use-row-selection'
import { useDataSource } from '../services/use-data-source'

/**
 * The UATs of a project (ADR 0019). An Admin sees every UAT, makes new ones from a Fase and
 * changes or deletes several at once (ADR 0032); a Pengguna sees "UAT saya": only the UATs
 * they were added to.
 */
export function UatListPage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const can = useCan(code)
  const manager = can('run.write')
  // The same permissions the server asks for, so nobody is offered what it would refuse.
  const canEdit = can(BULK_UPDATE_PERMISSIONS.uats)
  const canDelete = can(BULK_DELETE_PERMISSIONS.uats)
  const bulk = canEdit || canDelete
  const uats = useUats(code)
  const [status, setStatus] = useState('')
  const [phase, setPhase] = useState('')
  const all = uats.data ?? []
  const phases = [
    ...new Map(all.filter((u) => u.phase).map((u) => [u.phase!.id, u.phase!])).values(),
  ]
  const shown = all.filter(
    (u) => (!status || u.status_code === status) && (!phase || u.phase?.id === phase),
  )
  // Another filter starts a fresh selection, so no UAT out of sight is changed by accident.
  const picked = useRowSelection<UatSummaryDto>(
    shown,
    (uat) => uat.id,
    { row: (uat) => t('bulk.selectRow', { code: uat.name }), all: t('bulk.selectAll') },
    `${code}|${status}|${phase}`,
  )

  return (
    <>
      <PageHeader
        title={manager ? t('uat.title') : t('nav.myUat')}
        subtitle={manager ? t('uat.subtitle') : t('uat.mine.subtitle')}
        crumbs={[
          { label: code, to: projectPath(code) },
          { label: manager ? t('uat.title') : t('nav.myUat') },
        ]}
        actions={
          manager && (
            <ButtonLink to={projectPath(code, 'uat/baru')} icon={Plus}>
              {t('uat.new')}
            </ButtonLink>
          )
        }
      />
      {uats.isPending && <LoadingState rows={4} />}
      {uats.isError && <ErrorState error={uats.error} onRetry={() => void uats.refetch()} />}
      {uats.isSuccess && (
        <div className="space-y-4">
          {all.length > 0 && (
            <div className="space-y-3">
              <ChipFilter
                label={t('filters.status')}
                value={status}
                onChange={setStatus}
                options={RUN_STATUSES.filter((s) => all.some((u) => u.status_code === s)).map(
                  (s) => ({
                    value: s,
                    label: t(`codes.runStatus.${s}`),
                    count: all.filter((u) => u.status_code === s).length,
                  }),
                )}
              />
              {phases.length > 1 && (
                <ChipFilter
                  label={t('filters.phase')}
                  value={phase}
                  onChange={setPhase}
                  options={phases.map((p) => ({
                    value: p.id,
                    label: p.title,
                    count: all.filter((u) => u.phase?.id === p.id).length,
                  }))}
                />
              )}
            </div>
          )}
          {/* Mounted whatever the list shows, so the report stays after the last UAT is gone. */}
          {bulk && (
            <BulkTools
              noun="uats"
              ids={picked.ids}
              onClear={picked.clear}
              // Like Hapus UAT: a deleted UAT moves its results to "Tanpa UAT", which many pages
              // show, so everything is refreshed. That covers a status change as well, whose
              // own button refreshes only the structure.
              onChanged={() => queryClient.invalidateQueries()}
              edit={
                canEdit
                  ? {
                      fields: [
                        {
                          key: 'status_code',
                          label: t('bulk.editFields.status'),
                          options: RUN_STATUSES.map((s) => ({
                            value: s,
                            label: t(`codes.runStatus.${s}`),
                          })),
                        },
                      ],
                      // A move the rules refuse is skipped with its reason; a UAT that already
                      // has the status counts as "sudah sesuai".
                      run: (ids, _field, value) =>
                        ds.bulkUpdate(code, 'uats', {
                          ids,
                          changes: { status_code: value as RunStatus },
                        }),
                    }
                  : undefined
              }
              remove={
                canDelete
                  ? { run: (ids, dryRun) => ds.bulkDelete(code, 'uats', { ids, dry_run: dryRun }) }
                  : undefined
              }
            />
          )}
          {all.length === 0 ? (
            <EmptyState
              title={manager ? t('uat.emptyTitle') : t('uat.mine.emptyTitle')}
              description={manager ? t('uat.empty') : t('uat.mine.empty')}
              action={
                manager ? (
                  <ButtonLink to={projectPath(code, 'uat/baru')} icon={Plus}>
                    {t('uat.new')}
                  </ButtonLink>
                ) : undefined
              }
            />
          ) : shown.length === 0 ? (
            <EmptyState filtered description={t('uat.emptyFiltered')} />
          ) : (
            <>
              {bulk && <SelectAllRow selection={picked.selection} />}
              <ul
                aria-label={manager ? t('uat.title') : t('nav.myUat')}
                className="grid grid-cols-1 gap-4 lg:grid-cols-2"
              >
                {shown.map((uat) => (
                  <UatCard
                    key={uat.id}
                    code={code}
                    uat={uat}
                    select={
                      bulk
                        ? {
                            checked: picked.selection.isSelected(uat),
                            onChange: () => picked.selection.onToggle(uat),
                            label: t('bulk.selectRow', { code: uat.name }),
                          }
                        : undefined
                    }
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  )
}
