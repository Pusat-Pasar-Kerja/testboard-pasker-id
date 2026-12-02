import { z } from 'zod'
import type { IdString } from './api.js'
import type { SystemRole } from './permissions.js'
import { emailSchema } from './schemas.js'

/**
 * "Data pribadi" (ADR 0023): a Super Admin looks up what is kept about one e-mail and, when
 * its owner asks, erases it. Work results stay; the person can no longer be recognised.
 */
export const personalDataSearchSchema = z.object({ email: emailSchema })
export const personalDataEraseSchema = z.object({
  email: emailSchema,
  /** The Super Admin confirmed that this cannot be undone. */
  confirm: z.literal(true),
})
export type PersonalDataEraseInput = z.input<typeof personalDataEraseSchema>

export interface PersonalDataCounts {
  /** Results that name this e-mail as "Dilaporkan oleh". */
  results: number
  /** E-mails typed at a table (contact of a participant). */
  table_contacts: number
  /** Problems whose reporter left this e-mail as contact. */
  bug_contacts: number
  /** "Lupa email / kata sandi" requests. */
  recovery_requests: number
  /** Sign-in attempts kept for security. */
  login_records: number
  /** Activity log entries that mention the e-mail (masked, never deleted). */
  activity_mentions: number
}

export interface PersonalDataAccount {
  id: IdString
  display_name: string
  is_active: boolean
  system_role: SystemRole | null
  /** The owner's own Super Admin account: never erased here. */
  is_permanent: boolean
  /** UAT participant rows linked to the account. */
  participations: number
}

export interface PersonalDataReport {
  email: string
  account: PersonalDataAccount | null
  counts: PersonalDataCounts
}

export interface PersonalDataErased {
  /** The e-mail as kept in the activity log from now on, e.g. b***@contoh.go.id. */
  email_masked: string
  counts: PersonalDataCounts
  account: 'ANONYMISED' | 'KEPT' | 'NONE'
}

/** b***@contoh.go.id: enough to recognise one's own address, not to read it. */
export function maskedEmail(email: string): string {
  const at = email.indexOf('@')
  return at <= 0 ? '***' : `${email.slice(0, 1)}***${email.slice(at)}`
}
