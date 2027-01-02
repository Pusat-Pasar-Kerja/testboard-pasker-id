import {
  CYCLE_STATUSES,
  type BulkDeleteResult,
  type BulkSkipped,
  type CycleStatus,
  type PhaseDto,
  type PhaseFeatureDto,
} from '@testboard/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Copy,
  FlaskConical,
  Folder,
  FolderInput,
  FolderPlus,
  GripVertical,
  ListChecks,
  Pencil,
  Plus,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { BulkTools } from '../components/bulk/BulkTools'
import { PhaseEvidence } from '../components/evidence/EvidenceStrip'
import { startFeatureDrag } from '../components/phase/feature-drag'
import { DeletePhaseButton } from '../components/phase/DeletePhaseButton'
import { FeatureFolderDialog } from '../components/phase/FeatureFolderDialog'
import { FeatureTransferDialog } from '../components/phase/FeatureTransferDialog'
import { PhaseFormDialog } from '../components/phase/PhaseFormDialog'
import { CycleStatusBadge } from '../components/status/StatusBadges'
import { UatCard } from '../components/uat/UatCard'
import { DataMenu } from '../components/transfer/DataMenu'
import { Button, ButtonLink } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/Dialog'
import { SelectField } from '../components/ui/Form'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { SelectAllRow, SelectBox } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useToast } from '../components/ui/toast-context'
import { invalidateDevelopment } from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { useCycles } from '../hooks/queries'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { invalidateStructure, usePhaseTree, useUats } from '../hooks/structure-queries'
import { useRowSelection } from '../hooks/use-row-selection'
import { apiErrorText } from '../lib/api-errors'
import { DOT, formatPeriod, keepTogether, toLocale } from '../lib/format'
import { UNASSIGNED_PHASE } from '../lib/uat'
import { useDataSource } from '../services/use-data-source'
import { NotFoundPage } from './NotFoundPage'

/**
 * The feature folders of a Fase, like sub-folders in Google Drive (ADR 0020): open one, tick
 * several to copy or move them to another Fase at once or take them out of it (ADR 0032), use
 * the button on a folder, or drag folders onto a Fase in the left panel.
 */
function FeatureFolders({
  code,
  phase,
  canMove,
  canRemove,
}: {
  code: string
  phase: PhaseDto
  /** Copy or move folders to another Fase. */
  canMove: boolean
  /** Take folders out of this Fase (Keluarkan dari Fase). */
  canRemove: boolean
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const base = `fase/${phase.id ?? UNASSIGNED_PHASE}`
  // The scope of the single "Keluarkan dari Fase" on this page: this Fase, or Belum Masuk Fase.
  const scope = phase.id ?? 'none'
  const bulk = canMove || canRemove
  const picked = useRowSelection<PhaseFeatureDto>(
    phase.features,
    (feature) => feature.module.id,
    {
      row: (feature) => t('bulk.selectRow', { code: feature.module.name }),
      all: t('bulk.selectAll'),
    },
    `${code}|${scope}`,
  )
  const [transfer, setTransfer] = useState<{
    features: { id: string; name: string }[]
    mode: 'move' | 'copy'
  } | null>(null)
  // A folder dragged onto another Fase meanwhile is no longer here, so it drops out of the count.
  const here = new Map(phase.features.map((f) => [f.module.id, f]))
  const ids = picked.ids.filter((id) => here.has(id))
  const chosen = ids.map((id) => ({ id, name: here.get(id)?.module.name ?? '' }))

  /**
   * Keluarkan dari Fase for the ticked folders, through the single delete's own rules. In Belum
   * Masuk Fase a folder without scenarios is a Fitur that is in no Fase at all: there is nothing
   * to take out (its page offers Hapus Fitur instead), so it is skipped rather than reported as
   * done while it stays on screen.
   */
  const takeOut = async (list: string[], dryRun: boolean): Promise<BulkDeleteResult> => {
    const skipped: BulkSkipped[] = []
    const send: string[] = []
    for (const id of list) {
      const folder = here.get(id)
      if (phase.id === null && folder && folder.scenarios === 0) {
        skipped.push({ id, code: folder.module.module_code, reason: 'NOT_IN_A_PHASE' })
      } else send.push(id)
    }
    if (send.length === 0) return { outcomes: {}, effects: {}, skipped }
    const result = await ds.bulkDelete(code, 'phase_features', {
      ids: send,
      dry_run: dryRun,
      options: { scope },
    })
    return { ...result, skipped: [...skipped, ...result.skipped] }
  }

  return (
    // The number of columns follows the room the folders really have, not the screen.
    <div className="@container space-y-3">
      {/* Outside the list, so the report stays when the last folder leaves the Fase. */}
      {bulk && (
        <BulkTools
          noun="phase_features"
          ids={ids}
          onClear={picked.clear}
          // The refresh of the single "Keluarkan dari Fase" (DeleteFeatureButton).
          onChanged={() =>
            Promise.all([
              invalidateStructure(queryClient, code),
              invalidateDevelopment(queryClient, code),
            ])
          }
          remove={
            canRemove
              ? {
                  run: takeOut,
                  // Named like the single dialog: "Keluarkan … dari Siklus UAT 1 - 2026?"
                  titleValues: {
                    phase: phase.id === null ? t('phases.unassigned') : (phase.title ?? ''),
                  },
                }
              : undefined
          }
        >
          {canMove && (
            <>
              <Button
                variant="secondary"
                icon={Copy}
                onClick={() => setTransfer({ features: chosen, mode: 'copy' })}
              >
                {t('phases.transfer.bulkCopy')}
              </Button>
              <Button
                icon={FolderInput}
                onClick={() => setTransfer({ features: chosen, mode: 'move' })}
              >
                {t('phases.transfer.bulkMove')}
              </Button>
            </>
          )}
        </BulkTools>
      )}
      {phase.features.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('phases.noFeatures')}</p>
      ) : (
        <>
          {bulk && <SelectAllRow selection={picked.selection} />}
          <ul
            aria-label={t('phases.featuresHeading')}
            className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-3"
          >
            {phase.features.map((feature) => (
              <FeatureFolderCard
                key={feature.module.id}
                code={code}
                base={base}
                phase={phase}
                feature={feature}
                canMove={canMove}
                chosen={chosen}
                select={
                  bulk
                    ? {
                        checked: picked.selection.isSelected(feature),
                        onChange: () => picked.selection.onToggle(feature),
                        label: t('bulk.selectRow', { code: feature.module.name }),
                      }
                    : undefined
                }
                onTransfer={(features) => setTransfer({ features, mode: 'move' })}
              />
            ))}
          </ul>
          {canMove && <p className="text-xs text-ink-muted">{t('phases.transfer.dragHint')}</p>}
        </>
      )}
      {transfer && (
        <FeatureTransferDialog
          code={code}
          from={phase.id}
          features={transfer.features}
          initialMode={transfer.mode}
          onClose={() => setTransfer(null)}
          onDone={picked.clear}
        />
      )}
    </div>
  )
}

/** One feature folder: its name opens it; the checkbox sits above the link that covers it. */
function FeatureFolderCard({
  code,
  base,
  phase,
  feature,
  canMove,
  chosen,
  select,
  onTransfer,
}: {
  code: string
  base: string
  phase: PhaseDto
  feature: PhaseFeatureDto
  canMove: boolean
  /** The ticked folders: dragging a ticked folder takes all of them along. */
  chosen: { id: string; name: string }[]
  select?: { checked: boolean; onChange: () => void; label: string }
  onTransfer: (features: { id: string; name: string }[]) => void
}) {
  const { t } = useTranslation()
  const id = feature.module.id
  const name = feature.module.name
  const ticked = select?.checked ?? false
  return (
    <li
      draggable={canMove}
      onDragStart={(event) =>
        startFeatureDrag(event, {
          from: phase.id,
          features: ticked ? chosen : [{ id, name }],
        })
      }
      className={`relative flex flex-wrap items-center gap-3 rounded-xl border p-4 shadow-xs transition-shadow focus-within:ring-2 focus-within:ring-brand-500 hover:shadow-md @2xs:flex-nowrap ${
        ticked ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500' : 'border-line bg-surface'
      }`}
    >
      <span
        aria-hidden="true"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"
      >
        <Folder className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        {/* The whole name, however long: a cut-off name is hard to recognise. */}
        <Link
          to={projectPath(code, `${base}/fitur/${id}`)}
          className="font-semibold after:absolute after:inset-0 after:rounded-xl focus:outline-none"
        >
          {name}
        </Link>
        <p className="text-xs text-ink-muted">
          {[
            feature.module.module_code,
            t('phases.scenarioCount', { count: feature.scenarios }),
            feature.scenarios > 0 && t('phases.readyCount', { count: feature.ready }),
            // The testers' photos, so a tested folder is recognised before it is opened.
            feature.photos > 0 && t('evidence.photoCount', { count: feature.photos }),
            // A folder without scenarios says why it is there (ADR 0028).
            feature.scenarios === 0 &&
              feature.problems > 0 &&
              t('removal.feature.problemCount', { count: feature.problems }),
          ]
            .filter((part) => typeof part === 'string')
            .map(keepTogether)
            .join(DOT)}
        </p>
      </div>
      {/* One row, level with each other, under the name when the card is narrow. The button and
          the box sit above the link that covers the card, so they work without opening it. */}
      <div className="flex shrink-0 basis-full items-center justify-end gap-1.5 @2xs:basis-auto">
        {canMove && (
          <>
            <button
              type="button"
              onClick={() => onTransfer([{ id, name }])}
              aria-label={t('phases.transfer.open', { name })}
              title={t('phases.transfer.open', { name })}
              className="relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-50"
            >
              <FolderInput aria-hidden="true" className="size-5" />
            </button>
            <GripVertical
              aria-hidden="true"
              className="hidden size-4 shrink-0 text-ink-muted sm:block"
            />
          </>
        )}
        {select && (
          <div className="relative z-10">
            <SelectBox {...select} />
          </div>
        )}
      </div>
    </li>
  )
}

/** Status of a Fase, changed with a confirmation (nothing changes by accident). */
function PhaseStatus({ code, phase }: { code: string; phase: PhaseDto & { id: string } }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<CycleStatus | null>(null)
  const update = useMutation({
    mutationFn: (status_code: CycleStatus) => ds.updateCycle(code, phase.id, { status_code }),
    onSettled: () => setPending(null),
    onSuccess: async (saved) => {
      await invalidateStructure(queryClient, code)
      toast.show(t('phases.updated', { name: saved.title }))
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })
  return (
    <div className="w-52 max-w-full">
      <SelectField
        label={t('phases.status')}
        required
        value={phase.status_code ?? 'PLANNED'}
        disabled={update.isPending}
        onChange={(e) => {
          const next = e.target.value as CycleStatus
          if (next !== phase.status_code) setPending(next)
        }}
        options={CYCLE_STATUSES.map((s) => ({ value: s, label: t(`codes.cycleStatus.${s}`) }))}
      />
      <ConfirmDialog
        open={pending !== null}
        title={t('pages.cycles.statusConfirmTitle', {
          code: phase.title ?? '',
          status: pending ? t(`codes.cycleStatus.${pending}`) : '',
        })}
        body={t('pages.cycles.statusConfirmBody')}
        confirmLabel={t('pages.cycles.statusConfirm')}
        tone="primary"
        busy={update.isPending}
        onConfirm={() => pending && update.mutate(pending)}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}

/**
 * Inside one Fase (ADR 0019): its feature folders and the UATs that test it. "Belum masuk
 * fase" works the same way, for scenarios that have no Fase yet.
 */
export function PhasePage() {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const code = useProjectCode()
  const { cycleId = '' } = useParams()
  const can = useCan(code)
  const manager = can('run.write')
  const tree = usePhaseTree(code, manager)
  const uats = useUats(code, manager)
  const cycles = useCycles(code)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)

  if (!manager) return <NotFoundPage />
  if (tree.isPending) return <LoadingState rows={5} />
  if (tree.isError) return <ErrorState error={tree.error} onRetry={() => void tree.refetch()} />
  const unassigned = cycleId === UNASSIGNED_PHASE
  const phase = unassigned ? tree.data.unassigned : tree.data.phases.find((p) => p.id === cycleId)
  if (!phase) return <EmptyState description={t('phases.notFound')} />
  const cycle = cycles.data?.find((c) => c.id === cycleId)
  const phaseUats = (uats.data ?? []).filter((u) => u.phase?.id === cycleId)
  const name = unassigned ? t('phases.unassigned') : (phase.title ?? '')
  const period = formatPeriod(t, phase.starts_on, phase.ends_on, locale)
  const listPath = `${projectPath(code, 'test-cases')}?cycle=${unassigned ? 'none' : cycleId}`

  return (
    <>
      <PageHeader
        title={name}
        subtitle={
          unassigned
            ? t('phases.unassignedHint')
            : [phase.cycle_code, period].filter(Boolean).join(DOT)
        }
        crumbs={[
          { label: code, to: projectPath(code) },
          { label: t('phases.title'), to: projectPath(code, 'fase') },
          { label: name },
        ]}
        badges={phase.status_code ? <CycleStatusBadge status={phase.status_code} /> : undefined}
        actions={
          <>
            {can('report.export') && (
              <DataMenu
                code={code}
                exports={[
                  {
                    what: 'scenarios',
                    format: 'xlsx',
                    label: t('transfer.items.scenarios'),
                    query: { cycle: unassigned ? 'none' : cycleId },
                  },
                  {
                    what: 'scenarios',
                    format: 'zip',
                    label: t('transfer.items.scenariosZip'),
                    query: { cycle: unassigned ? 'none' : cycleId },
                  },
                  {
                    what: 'results',
                    format: 'xlsx',
                    label: t('transfer.items.results'),
                    query: { cycle: unassigned ? 'none' : cycleId },
                  },
                  {
                    what: 'results',
                    format: 'zip',
                    label: t('transfer.items.resultsZip'),
                    query: { cycle: unassigned ? 'none' : cycleId },
                  },
                ]}
                imports={[
                  {
                    kind: 'scenarios',
                    label: t('transfer.importTitle.scenarios'),
                    cycle: unassigned ? 'none' : cycleId,
                  },
                  { kind: 'results', label: t('transfer.importTitle.results') },
                ]}
              />
            )}
            <ButtonLink to={listPath} icon={ListChecks} variant="secondary">
              {t('phases.listScenarios')}
            </ButtonLink>
            {!unassigned && (
              <>
                <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                  {t('phases.edit')}
                </Button>
                {phase.id && (
                  <DeletePhaseButton
                    code={code}
                    phase={{ id: phase.id, title: name }}
                    otherPhases={tree.data.phases
                      .filter((p) => p.id && p.id !== phase.id)
                      .map((p) => ({ id: p.id as string, title: p.title ?? '' }))}
                  />
                )}
                <ButtonLink to={`${projectPath(code, 'uat/baru')}?fase=${cycleId}`} icon={Plus}>
                  {t('uat.newForPhase')}
                </ButtonLink>
              </>
            )}
          </>
        }
      />
      <div className="space-y-6">
        {!unassigned && cycle?.description && (
          <p className="max-w-3xl text-sm whitespace-pre-line text-ink-muted">
            {cycle.description}
          </p>
        )}
        <Section
          title={t('phases.featuresHeading')}
          description={unassigned ? t('phases.unassignedFeaturesHint') : t('phases.featuresHint')}
          action={
            !unassigned && phase.id ? (
              <Button variant="secondary" icon={FolderPlus} onClick={() => setAdding(true)}>
                {t('phases.addFeature')}
              </Button>
            ) : undefined
          }
        >
          <FeatureFolders
            code={code}
            phase={phase}
            canMove={can('case.write')}
            canRemove={can('module.manage')}
          />
          {phase.unsorted > 0 && (
            <p className="mt-4 text-sm text-ink-muted">
              {t('phases.unsorted', { count: phase.unsorted })}{' '}
              <Link to={listPath} className="font-semibold text-brand-700 hover:underline">
                {t('phases.listScenarios')}
              </Link>
            </p>
          )}
        </Section>
        {phase.photos > 0 && (
          <PhaseEvidence code={code} cycle={unassigned ? 'none' : cycleId} photos={phase.photos} />
        )}
        {!unassigned && (
          <Section
            title={t('phases.uatsHeading')}
            description={t('phases.uatsHint')}
            action={
              <ButtonLink
                to={`${projectPath(code, 'uat/baru')}?fase=${cycleId}`}
                icon={FlaskConical}
                variant="secondary"
                className="max-w-full max-sm:whitespace-normal"
              >
                {t('uat.newForPhase')}
              </ButtonLink>
            }
          >
            {phaseUats.length === 0 ? (
              <p className="text-sm text-ink-muted">{t('phases.noUats')}</p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {phaseUats.map((uat) => (
                  <UatCard key={uat.id} code={code} uat={uat} showPhase={false} />
                ))}
              </ul>
            )}
          </Section>
        )}
        {!unassigned && phase.id && (
          <Section title={t('phases.manageHeading')}>
            <PhaseStatus code={code} phase={{ ...phase, id: phase.id }} />
          </Section>
        )}
      </div>
      {editing && cycle && (
        <PhaseFormDialog code={code} phase={cycle} onClose={() => setEditing(false)} />
      )}
      {adding && phase.id && (
        <FeatureFolderDialog
          code={code}
          phase={{ ...phase, id: phase.id }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  )
}
