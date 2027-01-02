import { useQuery, type QueryClient } from '@tanstack/react-query'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'

/**
 * React Query hooks for Pengembangan (ADR 0029, ADR 0030): every Fitur of the project with
 * the rows of the progress workbook.
 */

const noRetryOnAuth = (failures: number, error: unknown) =>
  !(error instanceof ApiClientError && [401, 403, 404].includes(error.status)) && failures < 2

export function useDevFeatures(code: string, enabled = true) {
  const ds = useDataSource()
  return useQuery({
    queryKey: ['dev-features', code],
    queryFn: () => ds.listDevFeatures(code),
    enabled: enabled && Boolean(code),
    retry: noRetryOnAuth,
  })
}

/** The columns an admin chose for the public progress table ("Atur Kolom", ADR 0035). */
export function useDevPublicColumns(code: string, enabled = true) {
  const ds = useDataSource()
  return useQuery({
    queryKey: ['dev-public-columns', code],
    queryFn: () => ds.getDevPublicColumns(code),
    enabled: enabled && Boolean(code),
    retry: noRetryOnAuth,
  })
}

/** Progres Pengembangan on the public home page. */
export function usePublicDevelopment() {
  const ds = useDataSource()
  return useQuery({
    queryKey: ['public', 'development'],
    queryFn: () => ds.listPublicDevelopment(),
    refetchInterval: 60_000,
  })
}

/**
 * After a change: Pengembangan, the Fase tree (a new Fitur sits in "Belum Masuk Fase"), the
 * feature lists, the public section and the audit log.
 */
export async function invalidateDevelopment(queryClient: QueryClient, code: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['dev-features', code] }),
    queryClient.invalidateQueries({ queryKey: ['phase-tree', code] }),
    queryClient.invalidateQueries({ queryKey: ['modules', code] }),
    queryClient.invalidateQueries({ queryKey: ['dev-public-columns', code] }),
    queryClient.invalidateQueries({ queryKey: ['public', 'development'] }),
    queryClient.invalidateQueries({ queryKey: ['audit-logs', code] }),
  ])
}
