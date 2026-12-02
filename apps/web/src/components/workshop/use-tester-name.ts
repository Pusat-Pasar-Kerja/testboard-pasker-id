import { useState } from 'react'
import { useTableSession } from '../../layout/table-session'
import { readTesterName, storeTesterName } from '../../lib/workshop'

/**
 * The name on this device ("Yang mengisi"), remembered per table; text only. A listed name
 * whose e-mail is still missing does not count as chosen: the next tap asks for it (ADR 0021).
 */
export function useTesterName(tableId: string) {
  const session = useTableSession()
  const [name, setName] = useState<string | null>(() => readTesterName(tableId))
  const key = name?.toLocaleLowerCase('id')
  const member = key
    ? session.table.members.find((m) => m.name.toLocaleLowerCase('id') === key)
    : undefined
  return {
    name: member?.needs_email ? null : name,
    choose: (value: string | null) => {
      storeTesterName(tableId, value)
      setName(value)
    },
  }
}
