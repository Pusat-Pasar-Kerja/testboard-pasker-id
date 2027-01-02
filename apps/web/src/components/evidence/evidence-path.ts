import { projectPath } from '../../hooks/route-state'

/** A Fase, a Fitur or a UAT, as the filters of Foto & Bukti name them. */
export interface EvidencePlaceFilter {
  cycle?: string
  module?: string
  run?: string
}

/** Foto & Bukti, narrowed to what testers sent with their results in one place (ADR 0034). */
export const evidencePath = (code: string, place: EvidencePlaceFilter) =>
  `${projectPath(code, 'evidence')}?${new URLSearchParams({ ...place, usage: 'result' }).toString()}`
