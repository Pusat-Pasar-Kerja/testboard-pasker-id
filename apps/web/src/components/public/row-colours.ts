import type { PublicDevFeatureDto } from '@testboard/shared'

/** The row colours of the team's workbook: green, yellow, pink and white. */
export const ROW_COLOURS = ['released', 'building', 'held', 'waiting'] as const
export type RowColour = (typeof ROW_COLOURS)[number]

export const ROW_COLOUR: Record<RowColour, string> = {
  released: 'bg-success-soft',
  building: 'bg-warning-soft',
  held: 'bg-danger-soft',
  waiting: 'bg-surface',
}

/** The same colour one pixel past a cell: covers the hairline a screen at 125% shows there. */
export const ROW_SEAM: Record<RowColour, string> = {
  released: 'shadow-[1px_0_0_var(--color-success-soft)]',
  building: 'shadow-[1px_0_0_var(--color-warning-soft)]',
  held: 'shadow-[1px_0_0_var(--color-danger-soft)]',
  waiting: 'shadow-[1px_0_0_var(--color-surface)]',
}

/** A Fitur on hold is pink whatever its stage; the others follow the stage. */
export function rowColourOf(feature: PublicDevFeatureDto): RowColour {
  if (feature.status === 'ON_HOLD') return 'held'
  if (feature.stage === 'PRODUCTION') return 'released'
  if (feature.stage === 'DEVELOPMENT') return 'building'
  return 'waiting'
}
