import type { QueryClient } from '@tanstack/react-query'
import { siteBase } from '../../lib/download'

/**
 * The link to hand out (ADR 0026): the short base and the code after "#", so the code never
 * reaches server logs. The home page sends it on to the reset page.
 */
export function resetLinkUrl(token: string, base = siteBase()): string {
  return `${base}#${token}`
}

export async function invalidateRecovery(queryClient: QueryClient) {
  await Promise.all(
    ['recovery-requests', 'recovery-summary', 'reset-links', 'admin-users'].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  )
}
