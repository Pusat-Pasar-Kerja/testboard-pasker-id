import { devPercent, type DevFeatureDto, type DevRowDto } from '@testboard/shared'
import { useQueryClient } from '@tanstack/react-query'
import { Folder, Pencil, Plus, TrendingUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { invalidateDevelopment } from '../../hooks/development-queries'
import { projectPath } from '../../hooks/route-state'
import { useRowSelection } from '../../hooks/use-row-selection'
import { useDataSource } from '../../services/use-data-source'
import { BulkTools } from '../bulk/BulkTools'
import { DOT, formatDate, formatPercent, toLocale } from '../../lib/format'
import { UNASSIGNED_PHASE } from '../../lib/uat'
import { DevPriorityBadge, DevStageBadge, DevStatusBadge } from '../status/StatusBadges'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { DescriptionList, Section } from '../ui/Section'
import { SelectAllRow, SelectBox } from '../ui/SelectBox'
import { DeleteDevRowButton } from './DeleteDevRowButton'
import { DevPublicSwitch } from './DevPublicSwitch'
import { DevRowFormDialog } from './DevRowFormDialog'
import { PercentBar } from './PercentBar'

/** One percentage with where it comes from: the test results, or the team's own number. */
function PercentTile({
  label,
  value,
  auto,
  basis,
}: {
  label: string
  value: number | null
  /** QA % and UAT %: worked out from the results, or typed by the team. */
  auto?: boolean
  basis: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-canvas p-4">
      <p className="text-sm font-medium text-ink-muted">{label}</p>
      <PercentBar value={value} size="lg" />
      {/* Under the bar, so the numbers of all four tiles stay on one line. */}
      {auto !== undefined && value !== null && (
        <Badge
          className="self-start"
          tone={auto ? 'info' : 'muted'}
          label={auto ? t('development.auto') : t('development.typed')}
        />
      )}
      <p className="text-xs text-ink-muted">{basis}</p>
    </li>
  )
}

/** "KH-DEV-007 · Fase 2 · Rilis Q4-2026": how the team names a row. */
function rowTitle(row: DevRowDto) {
  return [row.code, row.phase_label?.trim(), row.release_label].filter(Boolean).join(DOT)
}

/**
 * Progres Pengembangan of one Fitur (ADR 0030), above its scenarios: the newest row in full,
 * the older ones (other releases) under it, and the Fase the Fitur is in. The people who manage
 * the project add, change and delete rows here and choose whether the public sees it.
 */
export function DevProgressBox({
  code,
  feature,
  features,
  writer,
  manager,
  currentPhase,
}: {
  code: string
  feature: DevFeatureDto
  /** Every Fitur of the project, for the row form. */
  features: readonly DevFeatureDto[]
  /** May add, change and delete rows and switch the public view. */
  writer: boolean
  /** May open the Fase folders. */
  manager: boolean
  /** The Fase this page is opened in; "none" for "Belum Masuk Fase". */
  currentPhase?: string | null
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const [editing, setEditing] = useState<DevRowDto | 'new' | null>(null)
  const ds = useDataSource()
  const queryClient = useQueryClient()
  const [latest, ...older] = feature.rows
  // Baris Progres in bulk (ADR 0032): the same bar as every other list, for the row writers.
  const picked = useRowSelection<DevRowDto>(
    feature.rows,
    (row) => row.id,
    { row: (row) => t('bulk.selectRow', { code: row.code }), all: t('bulk.selectAll') },
    `${code}:${feature.module.id}`,
  )
  const selectBox = (row: DevRowDto) =>
    writer ? (
      <SelectBox
        checked={picked.selection.isSelected(row)}
        onChange={() => picked.selection.onToggle(row)}
        label={picked.selection.rowLabel(row)}
      />
    ) : null
  const none = t('fields.none')
  const qa = devPercent(latest ?? null, feature.tests, 'qa')
  const uat = devPercent(latest ?? null, feature.tests, 'uat')
  const typedBasis = (value: number | null) =>
    value === null ? t('development.box.basisNone') : t('development.box.basisTeam')
  const testBasis = (shown: ReturnType<typeof devPercent>) =>
    shown.auto
      ? t('development.box.basisAuto', { passed: shown.passed, total: shown.total })
      : shown.value === null
        ? t('development.box.basisNone')
        : t('development.box.basisTyped')

  return (
    <Section
      title={t('development.box.heading')}
      action={
        writer && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <DevPublicSwitch code={code} feature={feature} />
            <Button variant="secondary" icon={Plus} onClick={() => setEditing('new')}>
              {t('development.newRow')}
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5">
        {writer && (
          <BulkTools
            noun="dev_rows"
            ids={picked.ids}
            onClear={picked.clear}
            onChanged={() => invalidateDevelopment(queryClient, code)}
            remove={{
              run: (ids, dryRun) => ds.bulkDelete(code, 'dev_rows', { ids, dry_run: dryRun }),
            }}
          />
        )}
        {writer && feature.rows.length > 1 && (
          <div className="-mb-3">
            <SelectAllRow selection={picked.selection} />
          </div>
        )}
        {!latest ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <TrendingUp aria-hidden="true" className="size-8 text-line-strong" />
            <p className="max-w-md text-sm text-ink-muted">
              {writer ? t('development.box.emptyWriter') : t('development.box.empty')}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                {selectBox(latest)}
                <div className="min-w-0 space-y-2">
                  <p className="font-semibold break-words">{rowTitle(latest)}</p>
                  <div className="flex flex-wrap gap-2">
                    <DevStatusBadge status={latest.status} />
                    {t(`codes.devStage.${latest.stage}`) !==
                      t(`codes.devStatus.${latest.status}`) && (
                      <DevStageBadge stage={latest.stage} />
                    )}
                    {latest.priority && <DevPriorityBadge priority={latest.priority} />}
                    {older.length > 0 && <Badge tone="muted" label={t('development.box.latest')} />}
                  </div>
                </div>
              </div>
              {writer && (
                <div className="flex shrink-0 gap-2">
                  <Button variant="secondary" icon={Pencil} onClick={() => setEditing(latest)}>
                    {t('development.edit')}
                  </Button>
                  <DeleteDevRowButton
                    code={code}
                    row={latest}
                    featureName={feature.module.name}
                    iconOnly
                  />
                </div>
              )}
            </div>
            <ul
              aria-label={t('development.box.percentHeading')}
              className="grid grid-cols-2 gap-3 xl:grid-cols-4"
            >
              <PercentTile
                label={t('development.field.progress')}
                value={latest.progress_pct}
                basis={typedBasis(latest.progress_pct)}
              />
              <PercentTile
                label={t('development.field.dev')}
                value={latest.dev_pct}
                basis={typedBasis(latest.dev_pct)}
              />
              <PercentTile
                label={t('development.field.qa')}
                value={qa.value}
                auto={qa.auto}
                basis={testBasis(qa)}
              />
              <PercentTile
                label={t('development.field.uat')}
                value={uat.value}
                auto={uat.auto}
                basis={testBasis(uat)}
              />
            </ul>
            <p className="text-xs text-ink-muted">{t('development.box.percentNote')}</p>
            <DescriptionList
              items={[
                { label: t('development.field.target'), value: latest.target_text ?? none },
                {
                  label: t('development.field.lastUpdate'),
                  value: latest.last_update_on ? formatDate(latest.last_update_on, locale) : none,
                },
                { label: t('development.field.owner'), value: latest.product_owner ?? none },
                {
                  label: t('development.field.followUp'),
                  value: latest.follow_up ?? none,
                },
              ]}
            />
            {older.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold">{t('development.box.older')}</h3>
                <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                  {older.map((row) => (
                    <li
                      key={row.id}
                      className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between ${
                        picked.selection.isSelected(row) ? 'bg-brand-50/70' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {selectBox(row)}
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-medium break-words">{rowTitle(row)}</p>
                          <p className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                            <DevStatusBadge status={row.status} />
                            <span>
                              {t('development.box.olderLine', {
                                progress:
                                  row.progress_pct === null
                                    ? none
                                    : formatPercent(row.progress_pct, locale, 2),
                                date: row.last_update_on
                                  ? formatDate(row.last_update_on, locale)
                                  : none,
                              })}
                            </span>
                          </p>
                        </div>
                      </div>
                      {writer && (
                        <div className="flex shrink-0 gap-2">
                          <Button
                            variant="secondary"
                            icon={Pencil}
                            onClick={() => setEditing(row)}
                            className="w-11 px-0"
                            aria-label={t('development.editFor', { code: row.code })}
                          >
                            {null}
                          </Button>
                          <DeleteDevRowButton
                            code={code}
                            row={row}
                            featureName={feature.module.name}
                            iconOnly
                          />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        <PhaseChips code={code} feature={feature} manager={manager} current={currentPhase} />
      </div>
      {editing && (
        <DevRowFormDialog
          code={code}
          row={editing === 'new' ? undefined : editing}
          features={features}
          initialFeature={feature.module.id}
          onClose={() => setEditing(null)}
        />
      )}
    </Section>
  )
}

/** The Fase the Fitur is in: one Fitur may be in several; the one on screen is marked. */
function PhaseChips({
  code,
  feature,
  manager,
  current,
}: {
  code: string
  feature: DevFeatureDto
  manager: boolean
  current?: string | null
}) {
  const { t } = useTranslation()
  const chip = 'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs'
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center">
      <p className="shrink-0 text-sm font-medium text-ink-muted">{t('development.box.phases')}</p>
      {feature.phases.length === 0 ? (
        <p className="text-sm text-ink-muted">{t('development.box.phasesNone')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {feature.phases.map((phase) => {
            const key = phase.id ?? 'none'
            const name = phase.title ?? t('phases.unassigned')
            const here = current !== undefined && (current ?? 'none') === key
            return (
              <li key={key}>
                {manager ? (
                  <Link
                    to={projectPath(
                      code,
                      `fase/${phase.id ?? UNASSIGNED_PHASE}/fitur/${feature.module.id}`,
                    )}
                    aria-current={here ? 'page' : undefined}
                    className={`${chip} font-medium ${
                      here
                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                        : 'border-line text-brand-700 hover:bg-brand-50'
                    }`}
                  >
                    <Folder aria-hidden="true" className="size-3.5 shrink-0" />
                    {name}
                  </Link>
                ) : (
                  <span className={`${chip} border-line text-ink-muted`}>
                    <Folder aria-hidden="true" className="size-3.5 shrink-0" />
                    {name}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
