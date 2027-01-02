import { isOpenDefect, type RunCaseDetail, type SimilarProblem } from '@testboard/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useDebounced } from '../../hooks/use-debounced'
import { useDataSource } from '../../services/use-data-source'

/**
 * Where a result that is a problem goes in Bug Reporting (ADR 0033): a new problem, or one that
 * is already there. Failing again while this scenario still has an open problem here is that
 * same problem, so it is chosen from the start; the tester can always choose another.
 */
export function useProblemChoice(
  code: string,
  detail: RunCaseDetail,
  text: string,
  enabled: boolean,
) {
  const ds = useDataSource()
  /** undefined: nothing chosen yet; null: a new problem. */
  const [choice, choose] = useState<string | null>()
  const q = useDebounced(text.trim(), 600)
  const similar = useQuery({
    queryKey: ['run-case', code, detail.run_case_id, 'similar-problems', q],
    queryFn: () => ds.listSimilarProblems(code, detail.run_case_id, q),
    enabled,
    placeholderData: keepPreviousData,
  })
  const candidates: SimilarProblem[] = similar.data ?? []
  const known = detail.linked_defects.find(
    (bug) => isOpenDefect(bug.status_code) && candidates.some((c) => c.id === bug.id),
  )
  const chosen = choice === undefined ? (known?.id ?? null) : choice
  return {
    candidates,
    /** The problem to add the result to; null = a new one. */
    sameAs: candidates.some((c) => c.id === chosen) ? chosen : null,
    choose,
    reset: () => choose(undefined),
  }
}
export type ProblemChoiceState = ReturnType<typeof useProblemChoice>
