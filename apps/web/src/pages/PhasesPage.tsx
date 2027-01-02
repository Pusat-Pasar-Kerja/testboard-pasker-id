import { CYCLE_STATUSES, type PhaseDto } from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { FileUp, FlaskConical, Folder, FolderInput, Images, ListChecks, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { BulkTools } from '../components/bulk/BulkTools'
import { PhaseFormDialog } from '../components/phase/PhaseFormDialog'
import { CycleStatusBadge } from '../components/status/StatusBadges'
import { Button, ButtonLink } from '../components/ui/Button'
import { SelectField } from '../components/ui/Form'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectAllRow, SelectBox } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { invalidateStructure, usePhaseTree } from '../hooks/structure-queries'
import { useRowSelection } from '../hooks/use-row-selection'
import { useDataSource } from '../services/use-data-source'
import { formatPeriod, toLocale } from '../lib/format'
import { hasPhaseContent, UNASSIGNED_PHASE } from '../lib/uat'
import { NotFoundPage } from './NotFoundPage'

type SavedPhase = PhaseDto & { id: string }
const isSaved = (phase: PhaseDto): phase is SavedPhase => phase.id !== null
const nameOf = (phase: PhaseDto) => phase.title ?? phase.cycle_code ?? ''

/** One Fase as a folder card: name, status, period and what is inside. */
function PhaseFolderCard({
  code,
  phase,
  select,
}: {
  code: string
  phase: PhaseDto
  /** The checkbox for bulk actions (ADR 0032); the folder of scenarios without a Fase has none. */
  select?: { checked: boolean; onChange: () => void; label: string }
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const unassigned = phase.id === null
  const period = formatPeriod(t, phase.starts_on, phase.ends_on, locale)
  const ready = phase.features.reduce((sum, f) => sum + f.ready, 0)
  return (
    <li
      className={`@container relative flex flex-col gap-3 rounded-xl border p-5 shadow-xs transition-shadow focus-within:ring-2 focus-within:ring-brand-500 hover:shadow-md ${
        unassigned
          ? 'border-dashed border-line-strong bg-canvas'
          : select?.checked
            ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500'
            : 'border-line bg-surface'
      }`}
    >
      {/* A narrow card, or large text: the status gets a line of its own, so the name has room. */}
      <div className="flex flex-wrap items-start gap-x-2 gap-y-3 @3xs:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden="true"
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${
              unassigned ? 'bg-neutral-soft text-ink-muted' : 'bg-brand-50 text-brand-700'
            }`}
          >
            {unassigned ? <FolderInput className="size-6" /> : <Folder className="size-6" />}
          </span>
          <div className="min-w-0">
            {!unassigned && (
              <p className="text-xs font-semibold text-brand-700">{phase.cycle_code}</p>
            )}
            <h2 className="text-lg leading-snug font-semibold break-words">
              <Link
                to={projectPath(code, `fase/${phase.id ?? UNASSIGNED_PHASE}`)}
                className="after:absolute after:inset-0 after:rounded-xl focus:outline-none"
              >
                {unassigned ? t('phases.unassigned') : phase.title}
              </Link>
            </h2>
            {period && <p className="text-xs text-ink-muted tabular-nums">{period}</p>}
            {unassigned && <p className="text-sm text-ink-muted">{t('phases.unassignedHint')}</p>}
          </div>
        </div>
        {phase.status_code && (
          <div className="order-last flex shrink-0 basis-full pl-14 @3xs:order-none @3xs:basis-auto @3xs:pl-0">
            <CycleStatusBadge status={phase.status_code} />
          </div>
        )}
        {/* Above the link that covers the card, so it can be ticked without opening it. */}
        {select && (
          <div className="relative z-10 -mt-2 -mr-2">
            <SelectBox {...select} />
          </div>
        )}
      </div>
      <ul className="mt-auto flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
        <li className="inline-flex items-center gap-1.5">
          <Folder aria-hidden="true" className="size-4" />
          {t('phases.featureCount', { count: phase.features.length })}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <ListChecks aria-hidden="true" className="size-4" />
          {t('phases.scenarioCount', { count: phase.scenarios })}
          {phase.scenarios > 0 && (
            <span className="text-xs">({t('phases.readyCount', { count: ready })})</span>
          )}
        </li>
        {!unassigned && (
          <li className="inline-flex items-center gap-1.5">
            <FlaskConical aria-hidden="true" className="size-4" />
            {t('uat.count', { count: phase.uats })}
          </li>
        )}
        {phase.photos > 0 && (
          <li className="inline-flex items-center gap-1.5">
            <Images aria-hidden="true" className="size-4" />
            {t('evidence.photoCount', { count: phase.photos })}
          </li>
        )}
      </ul>
    </li>
  )
}

/**
 * The top of the project, like "My Drive" (ADR 0019): every Fase is a folder; inside are
 * feature folders, inside those the scenarios. Scenarios not in a Fase yet have their own
 * folder, so nothing gets lost.
 */
export function PhasesPage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const can = useCan(code)
  const manager = can('run.write')
  const tree = usePhaseTree(code, manager)
  const [moveTo, setMoveTo] = useState('')
  const [params, setParams] = useSearchParams()
  const creating = params.get('baru') === '1'
  const setCreating = (open: boolean) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (open) next.set('baru', '1')
        else next.delete('baru')
        return next
      },
      { replace: true },
    )

  const phases = tree.data?.phases ?? []
  const unassigned = tree.data?.unassigned
  const picked = useRowSelection<SavedPhase>(
    phases.filter(isSaved),
    (phase) => phase.id,
    { row: (phase) => t('bulk.selectRow', { code: nameOf(phase) }), all: t('bulk.selectAll') },
    code,
  )
  // Where the contents of the deleted Fase go: a Fase that stays, or "Belum Masuk Fase".
  const targets = [
    ...phases
      .filter(isSaved)
      .filter((phase) => !picked.ids.includes(phase.id))
      .map((phase) => ({ value: phase.id, label: nameOf(phase) })),
    { value: 'none', label: t('bulk.deleteDialog.targetPhaseNone') },
  ]
  const target = targets.some((option) => option.value === moveTo)
    ? moveTo
    : (targets[0]?.value ?? 'none')

  if (!manager) return <NotFoundPage />

  return (
    <>
      <PageHeader
        title={t('phases.title')}
        subtitle={t('phases.subtitle')}
        crumbs={[{ label: code, to: projectPath(code) }, { label: t('phases.title') }]}
        actions={
          <>
            <ButtonLink to={projectPath(code, 'test-cases')} icon={ListChecks} variant="secondary">
              {t('phases.allScenarios')}
            </ButtonLink>
            <ButtonLink to={projectPath(code, 'imports')} icon={FileUp} variant="secondary">
              {t('phases.import')}
            </ButtonLink>
            <Button icon={Plus} onClick={() => setCreating(true)}>
              {t('phases.new')}
            </Button>
          </>
        }
      />
      {tree.isPending && <LoadingState rows={4} />}
      {tree.isError && <ErrorState error={tree.error} onRetry={() => void tree.refetch()} />}
      {tree.isSuccess && phases.length === 0 && !hasPhaseContent(unassigned) && (
        <EmptyState
          title={t('phases.emptyTitle')}
          description={t('phases.empty')}
          action={
            <Button icon={Plus} onClick={() => setCreating(true)}>
              {t('phases.new')}
            </Button>
          }
        />
      )}
      <BulkTools
        noun="phases"
        ids={picked.ids}
        onClear={picked.clear}
        onChanged={() => invalidateStructure(queryClient, code)}
        edit={{
          fields: [
            {
              key: 'status_code',
              label: t('bulk.editFields.status'),
              options: CYCLE_STATUSES.map((s) => ({
                value: s,
                label: t(`codes.cycleStatus.${s}`),
              })),
            },
          ],
          run: (ids, _field, value) =>
            ds.bulkUpdate(code, 'phases', {
              ids,
              changes: { status_code: value as (typeof CYCLE_STATUSES)[number] },
            }),
        }}
        remove={{
          run: (ids, dryRun) =>
            ds.bulkDelete(code, 'phases', { ids, dry_run: dryRun, options: { move_to: target } }),
          choiceKey: target,
          onOpen: () => setMoveTo(''),
          choices: (
            <SelectField
              label={t('bulk.deleteDialog.targetPhase')}
              required
              hint={t('bulk.deleteDialog.targetPhaseHint')}
              value={target}
              onChange={(event) => setMoveTo(event.target.value)}
              options={targets}
            />
          ),
        }}
      />
      {tree.isSuccess && phases.length > 0 && <SelectAllRow selection={picked.selection} />}
      {tree.isSuccess && (phases.length > 0 || hasPhaseContent(unassigned)) && (
        <ul
          aria-label={t('phases.title')}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3"
        >
          {phases.map((phase) => (
            <PhaseFolderCard
              key={phase.id}
              code={code}
              phase={phase}
              select={
                isSaved(phase)
                  ? {
                      checked: picked.selection.isSelected(phase),
                      onChange: () => picked.selection.onToggle(phase),
                      label: t('bulk.selectRow', { code: nameOf(phase) }),
                    }
                  : undefined
              }
            />
          ))}
          {unassigned && hasPhaseContent(unassigned) && (
            <PhaseFolderCard code={code} phase={unassigned} />
          )}
        </ul>
      )}
      {creating && <PhaseFormDialog code={code} onClose={() => setCreating(false)} />}
    </>
  )
}
