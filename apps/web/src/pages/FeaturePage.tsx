import { Bug, FileUp, Images, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { DeleteDevFeatureButton } from '../components/development/DeleteDevFeatureButton'
import { DevProgressBox } from '../components/development/DevProgressBox'
import { evidencePath } from '../components/evidence/evidence-path'
import { DeleteFeatureButton } from '../components/phase/DeleteFeatureButton'
import { FeatureFormDialog } from '../components/phase/FeatureFormDialog'
import { ScenarioList } from '../components/scenario/ScenarioList'
import { DataMenu } from '../components/transfer/DataMenu'
import { Button, ButtonLink } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useDevFeatures } from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { usePhaseTree } from '../hooks/structure-queries'
import { UNASSIGNED_PHASE } from '../lib/uat'
import { NotFoundPage } from './NotFoundPage'

/**
 * A feature folder inside a Fase (ADR 0019): its Progres Pengembangan (ADR 0030), then its
 * scenarios, each with the photos of its results (ADR 0034). Select scenarios to copy them to the
 * next Fase or move them, like in Drive. The feature is edited and taken out of the Fase here,
 * and its problems are one click away (ADR 0028).
 */
export function FeaturePage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const { cycleId = '', moduleId = '' } = useParams()
  const can = useCan(code)
  const manager = can('case.read')
  const tree = usePhaseTree(code, manager)
  const dev = useDevFeatures(code, manager)
  const [editing, setEditing] = useState(false)

  if (!manager) return <NotFoundPage />
  if (tree.isPending) return <LoadingState rows={6} />
  if (tree.isError) return <ErrorState error={tree.error} onRetry={() => void tree.refetch()} />
  const unassigned = cycleId === UNASSIGNED_PHASE
  const phase = unassigned ? tree.data.unassigned : tree.data.phases.find((p) => p.id === cycleId)
  const feature = phase?.features.find((f) => f.module.id === moduleId)
  if (!phase || !feature) return <EmptyState description={t('phases.featureNotFound')} />
  const phaseName = unassigned ? t('phases.unassigned') : (phase.title ?? '')
  const devFeature = dev.data?.find((f) => f.module.id === moduleId)
  // In no Fase and without scenarios: nothing to take out, so the Fitur itself can be deleted.
  const loose = unassigned && feature.scenarios === 0
  const newLink = unassigned
    ? `${projectPath(code, 'test-cases/new')}?fitur=${encodeURIComponent(feature.module.module_code)}`
    : `${projectPath(code, 'test-cases/new')}?fase=${cycleId}&fitur=${encodeURIComponent(
        feature.module.module_code,
      )}`

  return (
    <>
      <PageHeader
        title={feature.module.name}
        subtitle={t('phases.featureSubtitle', {
          phase: phaseName,
          count: feature.scenarios,
          ready: feature.ready,
        })}
        crumbs={[
          { label: code, to: projectPath(code) },
          { label: t('phases.title'), to: projectPath(code, 'fase') },
          { label: phaseName, to: projectPath(code, `fase/${cycleId}`) },
          { label: feature.module.name },
        ]}
        actions={
          can('case.write') && (
            <>
              <DataMenu
                code={code}
                exports={[
                  {
                    what: 'scenarios',
                    format: 'xlsx',
                    label: t('transfer.items.scenarios'),
                    query: {
                      cycle: unassigned ? 'none' : cycleId,
                      module: feature.module.module_code,
                    },
                  },
                  {
                    what: 'scenarios',
                    format: 'zip',
                    label: t('transfer.items.scenariosZip'),
                    query: {
                      cycle: unassigned ? 'none' : cycleId,
                      module: feature.module.module_code,
                    },
                  },
                  {
                    what: 'results',
                    format: 'xlsx',
                    label: t('transfer.items.results'),
                    query: {
                      cycle: unassigned ? 'none' : cycleId,
                      module: feature.module.module_code,
                    },
                  },
                  {
                    what: 'results',
                    format: 'zip',
                    label: t('transfer.items.resultsZip'),
                    query: {
                      cycle: unassigned ? 'none' : cycleId,
                      module: feature.module.module_code,
                    },
                  },
                ]}
                imports={[
                  {
                    kind: 'scenarios',
                    label: t('transfer.importTitle.scenarios'),
                    cycle: unassigned ? 'none' : cycleId,
                    module: feature.module.module_code,
                  },
                  { kind: 'results', label: t('transfer.importTitle.results') },
                ]}
              />
              <ButtonLink to={projectPath(code, 'imports')} icon={FileUp} variant="secondary">
                {t('phases.import')}
              </ButtonLink>
              {can('module.manage') && (
                <>
                  <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                    {t('removal.feature.edit')}
                  </Button>
                  {!loose ? (
                    <DeleteFeatureButton
                      code={code}
                      feature={feature.module}
                      phase={{ id: unassigned ? null : cycleId, name: phaseName }}
                    />
                  ) : (
                    devFeature &&
                    dev.data && (
                      <DeleteDevFeatureButton
                        code={code}
                        feature={devFeature}
                        features={dev.data}
                      />
                    )
                  )}
                </>
              )}
              <ButtonLink to={newLink} icon={Plus}>
                {t('pages.cases.create')}
              </ButtonLink>
            </>
          )
        }
      />
      {editing && (
        <FeatureFormDialog code={code} feature={feature.module} onClose={() => setEditing(false)} />
      )}
      <div className="mb-6">
        {dev.isPending && <LoadingState rows={2} />}
        {dev.isError && <ErrorState error={dev.error} onRetry={() => void dev.refetch()} />}
        {dev.data && devFeature && (
          <DevProgressBox
            code={code}
            feature={devFeature}
            features={dev.data}
            writer={can('devitem.write')}
            manager={manager}
            currentPhase={unassigned ? null : cycleId}
          />
        )}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-3xl min-w-0 flex-1 basis-80 text-sm text-ink-muted">
          {loose ? t('removal.feature.looseHint') : t('phases.featureHint')}
        </p>
        {feature.photos > 0 && (
          <ButtonLink
            to={evidencePath(code, {
              cycle: unassigned ? 'none' : cycleId,
              module: feature.module.id,
            })}
            icon={Images}
            variant="secondary"
          >
            {t('evidence.seeAllCount', { count: feature.photos })}
          </ButtonLink>
        )}
      </div>
      <ScenarioList
        code={code}
        cycle={unassigned ? 'none' : cycleId}
        module={feature.module.module_code}
        emptyText={t('phases.featureEmpty')}
        emptyAction={
          can('case.write') ? (
            <ButtonLink to={newLink} icon={Plus}>
              {t('pages.cases.create')}
            </ButtonLink>
          ) : undefined
        }
      />
      <div className="mt-6">
        <Section
          title={t('removal.feature.problemsHeading')}
          action={
            feature.problems > 0 ? (
              <ButtonLink
                to={`${projectPath(code, 'bugs')}?module=${feature.module.id}`}
                icon={Bug}
                variant="secondary"
              >
                {t('removal.feature.problemsOpen')}
              </ButtonLink>
            ) : undefined
          }
        >
          <p className="text-sm text-ink-muted">
            {feature.problems > 0
              ? t('removal.feature.problemsCount', { count: feature.problems })
              : t('removal.feature.problemsNone')}
          </p>
        </Section>
      </div>
    </>
  )
}
