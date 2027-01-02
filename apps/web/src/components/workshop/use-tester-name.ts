import { useSyncExternalStore } from 'react'
import { useTableSession } from '../../layout/table-session'
import { onTesterName, readTesterName, storeTesterName } from '../../lib/workshop'

/** The person of the table with this name, in any capitals. */
export const memberNamed = <T extends { name: string }>(members: T[], name: string) => {
  const key = name.trim().toLocaleLowerCase('id')
  return members.find((m) => m.name.toLocaleLowerCase('id') === key)
}

/**
 * The name on this device ("Yang mengisi"), remembered per table; text only. A listed name
 * whose e-mail is still missing does not count as chosen: the next tap asks for it (ADR 0021).
 */
export function useTesterName(tableId: string) {
  const session = useTableSession()
  const stored = useSyncExternalStore(onTesterName, () => readTesterName(tableId))
  const member = stored ? memberNamed(session.table.members, stored) : undefined
  return {
    name: member?.needs_email ? null : (member?.name ?? stored),
    choose: (value: string | null) => storeTesterName(tableId, value),
  }
}
export type Tester = ReturnType<typeof useTesterName>
