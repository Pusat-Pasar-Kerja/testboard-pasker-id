import { useQuery, type QueryClient } from '@tanstack/react-query'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'

/** React Query hooks for Pengembangan (ADR 0029): the rows of the progress workbook. */

const noRetryOnAuth = (failures: number, error: unknown) =>
  !(error instanceof ApiClientError && [401, 403, 404].includes(error.status)) && failures < 2

export function useDevItems(code: string, enabled = true) {
  const ds = useDataSource()
  return useQuery({
    queryKey: ['dev-items', code],
    queryFn: () => ds.listDevItems(code),
    enabled: enabled && Boolean(code),
    retry: noRetryOnAuth,
  })
}

export function useDevItem(code: string, itemId: string, enabled = true) {
  const ds = useDataSource()
  return useQuery({
    queryKey: ['dev-item', code, itemId],
    queryFn: () => ds.getDevItem(code, itemId),
    enabled: enabled && Boolean(code) && Boolean(itemId),
    retry: noRetryOnAuth,
  })
}

/** After a change: the list, every open row and the audit log. */
export async function invalidateDevelopment(queryClient: QueryClient, code: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['dev-items', code] }),
    queryClient.invalidateQueries({ queryKey: ['dev-item', code] }),
    queryClient.invalidateQueries({ queryKey: ['audit-logs', code] }),
  ])
}
