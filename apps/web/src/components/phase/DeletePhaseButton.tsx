import type { PhaseContentsDto } from '@testboard/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { projectPath } from '../../hooks/route-state'
import { invalidateStructure } from '../../hooks/structure-queries'
import { apiErrorText } from '../../lib/api-errors'
import { UNASSIGNED_PHASE } from '../../lib/uat'
import { useDataSource } from '../../services/use-data-source'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Dialog'
import { SelectField } from '../ui/Form'
import { useToast } from '../ui/toast-context'

const CONTENTS = ['features', 'scenarios', 'uats', 'problems', 'results'] as const

/**
 * "Hapus Fase" (ADR 0028). An empty Fase goes at once. Otherwise everything in it moves first
 * to the place chosen here (another Fase, or "Belum Masuk Fase" when it has no UAT), so no
 * scenario, result or problem is ever lost.
 */
export function DeletePhaseButton({
  code,
  phase,
  otherPhases,
}: {
  code: string
  phase: { id: string; title: string }
  otherPhases: { id: string; title: string }[]
}) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState('')
  const contents = useQuery({
    queryKey: ['phase-contents', code, phase.id],
    queryFn: () => ds.getPhaseContents(code, phase.id),
    enabled: open,
    staleTime: 0,
  })
  const data: PhaseContentsDto | undefined = contents.data
  const holds = data ? CONTENTS.some((key) => data[key] > 0) : false
  const needsPhase = Boolean(data && data.uats > 0)
  const options = [
    ...otherPhases.map((p) => ({ value: p.id, label: p.title })),
    ...(needsPhase ? [] : [{ value: UNASSIGNED_PHASE, label: t('phases.unassigned') }]),
  ]
  const chosen = target || options[0]?.value || ''
  const chosenName = options.find((o) => o.value === chosen)?.label ?? ''

  const remove = useMutation({
    mutationFn: () =>
      ds.deleteCycle(
        code,
        phase.id,
        holds ? (chosen === UNASSIGNED_PHASE ? null : chosen) : undefined,
      ),
    onSuccess: async () => {
      setOpen(false)
      toast.show(
        holds
          ? t('removal.phase.doneMoved', { name: phase.title, to: chosenName })
          : t('removal.phase.done', { name: phase.title }),
      )
      navigate(projectPath(code, holds ? `fase/${chosen}` : 'fase'), { replace: true })
      await invalidateStructure(queryClient, code)
      await queryClient.invalidateQueries({ queryKey: ['defects', code] })
    },
    onError: (error) => toast.show(apiErrorText(t, error), 'error'),
  })

  return (
    <>
      <Button
        variant="secondary"
        icon={Trash2}
        onClick={() => {
          setTarget('')
          setOpen(true)
        }}
      >
        {t('removal.phase.delete')}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('removal.phase.title', { name: phase.title })}
        confirmLabel={t('removal.phase.confirm')}
        busy={remove.isPending}
        confirmDisabled={!data || (holds && !chosen)}
        onConfirm={() => remove.mutate()}
        onCancel={() => setOpen(false)}
      >
        <div className="mt-3 space-y-3 text-sm text-ink-muted">
          {!data && (
            <p role="status">
              {contents.isError ? apiErrorText(t, contents.error) : t('removal.checking')}
            </p>
          )}
          {data && !holds && <p>{t('removal.phase.emptyBody')}</p>}
          {data && holds && (
            <>
              <p>{t('removal.phase.holdsBody')}</p>
              <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-neutral-soft p-3 text-ink">
                {CONTENTS.filter((key) => data[key] > 0).map((key) => (
                  <div key={key} className="contents">
                    <dt>{t(`removal.phase.contents.${key}`)}</dt>
                    <dd className="text-right font-semibold tabular-nums">{data[key]}</dd>
                  </div>
                ))}
              </dl>
              {options.length > 0 ? (
                <SelectField
                  label={t('removal.phase.moveTo')}
                  required
                  value={chosen}
                  onChange={(e) => setTarget(e.target.value)}
                  options={options}
                  hint={needsPhase ? t('removal.phase.uatsNeedPhase') : undefined}
                />
              ) : (
                <p role="alert" className="font-medium text-danger">
                  {t('removal.phase.noOtherPhase')}
                </p>
              )}
            </>
          )}
          {data && <p>{t('removal.irreversible')}</p>}
        </div>
      </ConfirmDialog>
    </>
  )
}
