import type { EvidenceThumb, ExecutionStatus } from '@testboard/shared'
import type { UseQueryResult } from '@tanstack/react-query'
import { Images } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useRun, useTestCases } from '../../hooks/queries'
import { projectPath } from '../../hooks/route-state'
import { formatNumber, toLocale } from '../../lib/format'
import { useDataSource } from '../../services/use-data-source'
import { ExecutionStatusBadge } from '../status/StatusBadges'
import { ButtonLink } from '../ui/Button'
import { Section } from '../ui/Section'
import { ErrorState, LoadingState } from '../ui/States'
import { evidencePath, type EvidencePlaceFilter } from './evidence-path'
import { Lightbox } from './Lightbox'

/** Two full rows on a laptop, three on a tablet; a phone shows six, with large text three. */
const TILES = 12

const photosOf = (files: EvidenceThumb[]) => files.filter((f) => f.evidence_type === 'SCREENSHOT')

/** One tested scenario: its result and its photos, newest first. */
interface Tile {
  id: string
  code: string
  title: string
  status: ExecutionStatus
  path: string
  photos: EvidenceThumb[]
}

/**
 * "Foto Bukti" of a Fase or a UAT (ADR 0034): the scenarios tested last, one picture each, so a
 * scenario with nine photos does not fill the row. A picture opens all photos of its scenario.
 */
function EvidenceStrip({
  code,
  description,
  place,
  photos,
  tiles,
  state,
}: {
  code: string
  description: string
  place: EvidencePlaceFilter
  /** Every photo of this place, not only the ones shown here. */
  photos: number
  tiles: Tile[]
  state: UseQueryResult
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const ds = useDataSource()
  const [open, setOpen] = useState<{ tile: Tile; index: number } | null>(null)
  return (
    <Section
      title={`${t('evidence.stripTitle')} (${formatNumber(photos, locale)})`}
      description={description}
      action={
        <ButtonLink to={evidencePath(code, place)} icon={Images} variant="secondary">
          {t('evidence.seeAll')}
        </ButtonLink>
      }
    >
      {state.isPending && <LoadingState rows={2} />}
      {state.isError && <ErrorState error={state.error} onRetry={() => void state.refetch()} />}
      {tiles.length > 0 && (
        <div className="@container">
          <ul
            aria-label={t('evidence.stripTitle')}
            className="grid grid-cols-1 gap-x-3 gap-y-4 @max-3xs:[&>li:nth-child(n+4)]:hidden @max-lg:[&>li:nth-child(n+7)]:hidden @3xs:grid-cols-2 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6"
          >
            {tiles.map((tile) => {
              const newest = tile.photos[0]
              if (!newest) return null
              const label = t('evidence.openPhotos', { count: tile.photos.length, name: tile.code })
              return (
                <li key={tile.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setOpen({ tile, index: 0 })}
                    aria-label={label}
                    title={label}
                    className="group relative block aspect-video w-full overflow-hidden rounded-lg border border-line bg-neutral-soft"
                  >
                    <img
                      src={ds.fileUrl(
                        code,
                        newest.id,
                        newest.has_thumbnail ? 'thumbnail' : 'preview',
                      )}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
                    />
                    {tile.photos.length > 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1.5 bottom-1.5 rounded-full border border-line bg-surface/95 px-2 py-0.5 text-[0.6875rem] leading-tight font-semibold text-ink tabular-nums"
                      >
                        {t('evidence.photoCount', { count: tile.photos.length })}
                      </span>
                    )}
                  </button>
                  <Link
                    to={projectPath(code, tile.path)}
                    className="mt-1.5 block truncate text-xs font-semibold text-brand-700 hover:underline"
                  >
                    {tile.code}
                  </Link>
                  <p className="truncate text-xs text-ink-muted" title={tile.title}>
                    {tile.title}
                  </p>
                  <div className="mt-1">
                    <ExecutionStatusBadge status={tile.status} />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {open && (
        <Lightbox
          files={open.tile.photos}
          index={open.index}
          urlOf={(file, kind) => ds.fileUrl(code, file.id, kind)}
          onIndex={(index) => setOpen({ tile: open.tile, index })}
          onClose={() => setOpen(null)}
          linkOf={() => ({
            to: projectPath(code, open.tile.path),
            label: t('evidence.openScenario', { code: open.tile.code }),
          })}
        />
      )}
    </Section>
  )
}

/** The photos of a Fase; `photos` comes from the Fase tree, which the page already has. */
export function PhaseEvidence({
  code,
  cycle,
  photos,
}: {
  code: string
  /** The Fase id, or 'none' for Belum Masuk Fase. */
  cycle: string
  photos: number
}) {
  const { t } = useTranslation()
  const rows = useTestCases(code, { cycle, photos: true, sort: '-tested_at', page_size: TILES })
  return (
    <EvidenceStrip
      code={code}
      description={t('phases.photosHint')}
      place={{ cycle }}
      photos={photos}
      state={rows}
      tiles={(rows.data?.data ?? []).map((row) => ({
        id: row.id,
        code: row.case_code,
        title: row.title,
        status: row.latest_result?.result_status ?? 'NOT_RUN',
        path: `test-cases/${row.id}`,
        photos: photosOf(row.evidence),
      }))}
    />
  )
}

/** The photos recorded in one UAT; nothing shows while testers have not sent any. */
export function UatEvidence({ code, uatId }: { code: string; uatId: string }) {
  const { t } = useTranslation()
  const run = useRun(code, uatId)
  const tested = (run.data?.run_cases ?? [])
    .map((row) => ({ row, photos: photosOf(row.evidence) }))
    .filter(({ photos }) => photos.length > 0)
    .sort((a, b) => (b.row.last_tested_at ?? '').localeCompare(a.row.last_tested_at ?? ''))
  if (tested.length === 0) return null
  return (
    <EvidenceStrip
      code={code}
      description={t('uat.photosHint')}
      place={{ run: uatId }}
      photos={tested.reduce((sum, { photos }) => sum + photos.length, 0)}
      state={run}
      tiles={tested.slice(0, TILES).map(({ row, photos }) => ({
        id: row.run_case_id,
        code: row.case_code,
        title: row.title,
        status: row.latest_status,
        path: `runs/${uatId}/cases/${row.run_case_id}`,
        photos,
      }))}
    />
  )
}
