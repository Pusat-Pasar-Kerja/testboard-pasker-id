import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useParams } from 'react-router'
import { DeleteDevFeatureButton } from '../components/development/DeleteDevFeatureButton'
import { DevProgressBox } from '../components/development/DevProgressBox'
import { FeatureFormDialog } from '../components/phase/FeatureFormDialog'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useDevFeatures } from '../hooks/development-queries'
import { useCan } from '../hooks/permissions'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { devFeaturePath, devPhaseKey } from '../lib/development'

/**
 * A Fitur opened from Pengembangan (ADR 0030). The people who manage the project land on the
 * same Fitur page as from its Fase, with Progres Pengembangan above the scenarios; here they
 * see a Fitur that is in no Fase. A Pengguna, who does not see the Fase folders, reads the
 * progress of every Fitur here.
 */
export function DevFeaturePage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const { moduleId = '' } = useParams()
  const { pathname } = useLocation()
  const can = useCan(code)
  const manager = can('case.read')
  const writer = can('devitem.write')
  const recorder = can('module.manage')
  const features = useDevFeatures(code)
  const [editing, setEditing] = useState(false)

  if (features.isPending) return <LoadingState rows={6} />
  if (features.isError) {
    return <ErrorState error={features.error} onRetry={() => void features.refetch()} />
  }
  const feature = features.data.find((f) => f.module.id === moduleId)
  if (!feature) return <EmptyState description={t('development.detail.notFound')} />
  const target = devFeaturePath(code, feature, manager)
  if (target !== pathname) return <Navigate replace to={target} />
  const phase = feature.rows[0]?.phase_label?.trim() || null
  const listPath = projectPath(code, 'pengembangan')

  return (
    <>
      <PageHeader
        title={feature.module.name}
        subtitle={feature.module.description ?? undefined}
        crumbs={[
          { label: code, to: projectPath(code) },
          { label: t('development.title'), to: listPath },
          {
            label: phase ?? t('nav.devNoPhase'),
            to: `${listPath}?fase=${encodeURIComponent(devPhaseKey(phase))}`,
          },
          { label: feature.module.name },
        ]}
        actions={
          recorder && (
            <>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                {t('removal.feature.edit')}
              </Button>
              <DeleteDevFeatureButton code={code} feature={feature} features={features.data} />
            </>
          )
        }
      />
      {editing && (
        <FeatureFormDialog code={code} feature={feature.module} onClose={() => setEditing(false)} />
      )}
      <DevProgressBox
        code={code}
        feature={feature}
        features={features.data}
        writer={writer}
        manager={manager}
      />
    </>
  )
}

/** A v1.10.0 address of a row (…/pengembangan/12) opens the Fitur the row belongs to. */
export function DevRowRedirect() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const { devItemId = '' } = useParams()
  const can = useCan(code)
  const features = useDevFeatures(code)
  if (features.isPending) return <LoadingState rows={6} />
  if (features.isError) {
    return <ErrorState error={features.error} onRetry={() => void features.refetch()} />
  }
  const feature = features.data.find((f) => f.rows.some((r) => r.id === devItemId))
  if (!feature) return <EmptyState description={t('development.detail.notFound')} />
  return <Navigate replace to={devFeaturePath(code, feature, can('case.read'))} />
}
