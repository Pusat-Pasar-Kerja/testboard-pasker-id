import { z } from 'zod'
import type { IdString } from './api.js'

/**
 * Deleting things (ADR 0028, owner's request of 2 Dec 2026: everything has add, edit and delete
 * on its own page). Evidence never disappears silently: a scenario that already has results is
 * archived with them instead of deleted, a deleted Fase hands its contents to another Fase, and
 * a deleted account keeps its name on the work it did.
 */

const idString = z.string().regex(/^\d{1,20}$/)

/** What a Fase holds, shown before it is deleted. */
export interface PhaseContentsDto {
  features: number
  /** Every scenario saved in the Fase, archived ones too. */
  scenarios: number
  uats: number
  problems: number
  /** Results recorded without a UAT on its scenarios. */
  results: number
}

/** Where the contents of a deleted Fase go: another Fase, or "Belum Masuk Fase" (none). */
export const phaseDeleteQuerySchema = z.object({
  move_to: z.union([idString, z.literal('none')]).optional(),
})

export interface PhaseDeletedDto {
  moved: PhaseContentsDto
}

/** The scenarios of a feature: how many, and how many already have results (kept, archived). */
export interface ScenarioCountDto {
  scenarios: number
  tested: number
}

/** What a feature holds, shown before it is deleted from one Fase or from every Fase. */
export interface FeatureContentsDto {
  /** In the Fase it is deleted from. */
  here: ScenarioCountDto
  /** In every Fase together. */
  everywhere: ScenarioCountDto
  /** The other Fase where this feature also has a folder (id null: "Belum Masuk Fase"). */
  other_phases: { id: IdString | null; title: string | null }[]
  /** Problems filed under this feature: they stay, and only lose the feature when it goes. */
  problems: number
  /**
   * Whether deleting from this Fase (here) or from every Fase leaves nothing that uses the
   * feature, so the feature itself goes (and its problems need a place).
   */
  removes_feature: { here: boolean; everywhere: boolean }
}

/**
 * Delete a feature folder from one Fase (an id, or "none" for "Belum Masuk Fase") or from every
 * Fase ("all"). When no folder is left, the feature itself goes and its problems move to
 * `problems_to` (another feature) or keep no feature.
 */
export const featureDeleteQuerySchema = z.object({
  scope: z.union([idString, z.literal('none'), z.literal('all')]),
  problems_to: idString.optional(),
})

export interface FeatureDeletedDto {
  deleted_scenarios: number
  archived_scenarios: number
  /** True when no folder was left, so the feature is gone from the project. */
  feature_removed: boolean
}

/** What an account has done, shown before it is deleted. */
export interface AccountHistoryDto {
  results: number
  problems: number
  comments: number
  scenarios: number
  projects: number
  /** Nothing done yet: the account is removed completely. Otherwise its name stays on its work. */
  removable: boolean
}

/** A comment on a problem, corrected by the person who wrote it. */
export const commentUpdateSchema = z.object({ body: z.string().trim().min(1).max(20_000) })

/** Deleting a whole project: its code is typed again, so it never happens by accident. */
export const projectDeleteQuerySchema = z.object({ code: z.string().trim().min(1).max(40) })

export type PhaseDeleteQuery = z.input<typeof phaseDeleteQuerySchema>
export type FeatureDeleteQuery = z.input<typeof featureDeleteQuerySchema>
export type CommentUpdateInput = z.input<typeof commentUpdateSchema>
