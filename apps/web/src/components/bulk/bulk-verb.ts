import type { BulkDeleteKind, BulkSiteKind } from '@testboard/shared'

/** Every list with bulk actions (ADR 0032). */
export type BulkNoun = BulkDeleteKind | BulkSiteKind

/**
 * The verb of Hapus Sekaligus on a list, the same as its single action: what only leaves a
 * Fase, a UAT or a project is taken out (Keluarkan), a public report is thrown away (Buang),
 * and everything else is deleted (Hapus).
 */
export type BulkVerb = 'delete' | 'remove' | 'discard'

const REMOVED = ['phase_features', 'participants', 'run_cases', 'members'] as const
export type RemovedNoun = (typeof REMOVED)[number]

export function isRemovedNoun(noun: BulkNoun): noun is RemovedNoun {
  return (REMOVED as readonly string[]).includes(noun)
}

export function bulkVerbOf(noun: BulkNoun): BulkVerb {
  if (isRemovedNoun(noun)) return 'remove'
  return noun === 'public_reports' ? 'discard' : 'delete'
}

/**
 * Lists whose dialog also says what else goes and what stays, in the words of their single
 * dialog (a UAT takes its people and table cards with it, a member keeps the account).
 */
const NOTED = [
  'phase_features',
  'dev_features',
  'dev_rows',
  'scenarios',
  'uats',
  'participants',
  'tables',
  'run_cases',
  'executions',
  'defects',
  'public_reports',
  'files',
  'suites',
  'members',
  'projects',
  'users',
] as const
export type NotedNoun = (typeof NOTED)[number]

export function hasNote(noun: BulkNoun): noun is NotedNoun {
  return (NOTED as readonly string[]).includes(noun)
}
