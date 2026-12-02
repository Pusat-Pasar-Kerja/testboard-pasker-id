import {
  ACCOUNT_COLUMNS,
  cellLines,
  emailSchema,
  GROUP_COLUMNS,
  PARTICIPANT_COLUMNS,
  type TransferMessage,
} from '@testboard/shared'
import type { Context } from 'hono'
import type { Pool, PoolConnection } from 'mysql2/promise'
import { ensureProjectTask, findOrCreatePerson } from '../access/people.js'
import { revokeUserSessions } from '../auth/sessions.js'
import { execute, insertedId, select, withTransaction } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import { insertGroup } from '../routes/uats.js'
import type { AppEnv } from '../types.js'
import { loadUat, participantRows, placeParticipant } from '../uat/service.js'
import { findSheet, type Plan, type PlannedRow } from './import-project.js'
import { SourceError, type ImportSource } from './source.js'

const plain = (text: string | null | undefined) =>
  (text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const msg = (level: TransferMessage['level'], code: string, value?: string): TransferMessage =>
  value === undefined ? { level, code } : { level, code, value }

function tableNumber(text: string | undefined): number | null | 'bad' {
  if (!text?.trim()) return null
  const n = Number(text.trim())
  return Number.isInteger(n) && n >= 1 && n <= 999 ? n : 'bad'
}

// ===================================================================================== UAT

interface GroupPayload {
  kind: 'group'
  existingId: string | null
  name: string
  tableNumber: number | null
  rename: boolean
  moduleIds: string[]
}

interface PersonPayload {
  kind: 'person'
  existingId: string | null
  linkAccount: boolean
  name: string
  email: string | null
  /** The group by its key in this import ("#<number>" or "n:<name>"), or null. */
  group: string | null
  moveGroup: boolean
  moduleIds: string[]
}

export type UatPayload = GroupPayload | PersonPayload

const groupKey = (name: string, number: number | null) =>
  number !== null ? `#${number}` : `n:${plain(name)}`

/**
 * A UAT's people, groups and the features they work on, from the "Peserta" and "Kelompok"
 * sheets (ADR 0022): added or updated, never removed. Groups are found by table number, then
 * name; people by their e-mail account, then name.
 */
export async function planUat(
  pool: Pool,
  project: { id: string },
  runId: string,
  source: ImportSource,
): Promise<Plan<UatPayload>> {
  const uat = await loadUat(pool, project.id, runId)
  if (uat.status_code === 'LOCKED') {
    throw new AppError(409, 'CONFLICT', 'A locked UAT cannot be changed.')
  }
  const optional = <T>(find: () => T): T | null => {
    try {
      return find()
    } catch {
      return null
    }
  }
  let groupSheet = optional(() => findSheet(source, GROUP_COLUMNS, 'name'))
  const peopleSheet = optional(() => findSheet(source, PARTICIPANT_COLUMNS, 'name'))
  // A sheet with both a "Kelompok" and "Peserta" header is the people sheet, not the groups.
  if (groupSheet && peopleSheet && groupSheet.sheet === peopleSheet.sheet) {
    groupSheet = source.sheets.length > 1 ? findOtherGroupSheet(source, peopleSheet.sheet) : null
  }
  if (!groupSheet && !peopleSheet) throw new SourceError('NOT_RECOGNIZED')

  const [features, groups, people, direct] = await Promise.all([
    select<{ id: string; module_code: string; name: string }>(
      pool,
      `SELECT m.id, m.module_code, m.name FROM uat_features f JOIN modules m ON m.id = f.module_id
        WHERE f.run_id = ?`,
      [runId],
    ),
    select<{ id: string; name: string; table_number: number | null }>(
      pool,
      'SELECT id, name, table_number FROM workshop_tables WHERE run_id = ?',
      [runId],
    ),
    participantRows(pool, runId),
    select<{ member_id: string; module_id: string }>(
      pool,
      `SELECT fp.member_id, fp.module_id FROM uat_feature_people fp
         JOIN workshop_table_members m ON m.id = fp.member_id
        WHERE m.run_id = ?`,
      [runId],
    ),
  ])
  const groupModules = await select<{ table_id: string; module_id: string }>(
    pool,
    `SELECT tm.table_id, tm.module_id FROM workshop_table_modules tm
       JOIN workshop_tables t ON t.id = tm.table_id
      WHERE t.run_id = ?`,
    [runId],
  )
  const featureIds = (cell: string | undefined, messages: TransferMessage[]) => {
    const ids: string[] = []
    for (const name of cellLines(cell)) {
      const found = features.find(
        (f) => plain(f.name) === plain(name) || plain(f.module_code) === plain(name),
      )
      if (found) ids.push(String(found.id))
      else messages.push(msg('warning', 'FEATURE_NOT_IN_UAT', name))
    }
    return [...new Set(ids)]
  }

  const plan: Plan<UatPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }
  /** Groups known after this import: existing ones and the ones this file creates. */
  const known = new Map<string, { name: string; number: number | null; id: string | null }>()
  for (const g of groups) {
    const number = g.table_number === null ? null : Number(g.table_number)
    known.set(groupKey(g.name, number), { name: g.name, number, id: String(g.id) })
    known.set(`n:${plain(g.name)}`, { name: g.name, number, id: String(g.id) })
  }

  const seenGroups = new Set<string>()
  for (const { row, values } of groupSheet?.rows ?? []) {
    const messages: TransferMessage[] = []
    const name = values.name?.trim().slice(0, 120) ?? ''
    const base = {
      sheet: groupSheet?.sheet ?? '',
      row,
      label: name || '-',
      messages,
      fileCells: [],
    }
    if (!name) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'NAME_REQUIRED')] })
      continue
    }
    let number = tableNumber(values.table_number)
    if (number === 'bad') {
      messages.push(msg('warning', 'BAD_NUMBER', values.table_number))
      number = null
    }
    const key = groupKey(name, number)
    if (seenGroups.has(key) || seenGroups.has(`n:${plain(name)}`)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'DUPLICATE_IN_FILE')] })
      continue
    }
    seenGroups.add(key)
    seenGroups.add(`n:${plain(name)}`)
    const existing =
      (number !== null
        ? groups.find((g) => g.table_number !== null && Number(g.table_number) === number)
        : undefined) ?? groups.find((g) => plain(g.name) === plain(name))
    const moduleIds = featureIds(values.features, messages)
    if (existing) {
      const has = new Set(
        groupModules
          .filter((m) => String(m.table_id) === String(existing.id))
          .map((m) => String(m.module_id)),
      )
      const adds = moduleIds.filter((id) => !has.has(id))
      const rename = existing.name !== name
      plan.rows.push({
        ...base,
        action: adds.length > 0 || rename ? 'UPDATE' : 'UNCHANGED',
        payload: {
          kind: 'group',
          existingId: String(existing.id),
          name,
          tableNumber: number,
          rename,
          moduleIds: adds,
        },
      })
      known.set(key, { name, number, id: String(existing.id) })
      known.set(`n:${plain(name)}`, { name, number, id: String(existing.id) })
      continue
    }
    plan.rows.push({
      ...base,
      action: 'CREATE',
      payload: {
        kind: 'group',
        existingId: null,
        name,
        tableNumber: number,
        rename: false,
        moduleIds,
      },
    })
    known.set(key, { name, number, id: null })
    known.set(`n:${plain(name)}`, { name, number, id: null })
  }

  const seenPeople = new Set<string>()
  for (const { row, values } of peopleSheet?.rows ?? []) {
    const messages: TransferMessage[] = []
    const name = values.name?.trim().slice(0, 100) ?? ''
    const base = {
      sheet: peopleSheet?.sheet ?? '',
      row,
      label: [name, values.email].filter(Boolean).join(' · ') || '-',
      messages,
      fileCells: [],
    }
    if (!name) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'NAME_REQUIRED')] })
      continue
    }
    let email: string | null = null
    if (values.email?.trim()) {
      const parsed = emailSchema.safeParse(values.email.trim())
      if (!parsed.success) {
        plan.rows.push({
          ...base,
          action: 'ERROR',
          messages: [msg('error', 'INVALID_EMAIL', values.email)],
        })
        continue
      }
      email = parsed.data
    }
    const personKey = email ?? `n:${plain(name)}`
    if (seenPeople.has(personKey)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'DUPLICATE_IN_FILE')] })
      continue
    }
    seenPeople.add(personKey)

    let group: string | null = null
    let number = tableNumber(values.table_number)
    if (number === 'bad') {
      messages.push(msg('warning', 'BAD_NUMBER', values.table_number))
      number = null
    }
    if (number !== null || values.group?.trim()) {
      const byNumber = number !== null ? known.get(`#${number}`) : undefined
      const byName = values.group?.trim() ? known.get(`n:${plain(values.group)}`) : undefined
      const found = byNumber ?? byName
      if (found) group = groupKey(found.name, found.number)
      else messages.push(msg('warning', 'GROUP_NOT_FOUND', values.group ?? String(number)))
    }
    const moduleIds = featureIds(values.features, messages)
    const existing =
      (email ? people.find((p) => p.email?.toLowerCase() === email) : undefined) ??
      people.find((p) => p.user_id === null && plain(p.display_name) === plain(name))
    if (existing) {
      const has = new Set(
        direct
          .filter((d) => String(d.member_id) === String(existing.id))
          .map((d) => String(d.module_id)),
      )
      const adds = moduleIds.filter((id) => !has.has(id))
      const currentGroup =
        existing.table_id === null
          ? null
          : groupKey(
              existing.group_name ?? '',
              existing.table_number === null ? null : Number(existing.table_number),
            )
      const moveGroup = group !== null && group !== currentGroup
      const linkAccount = email !== null && existing.user_id === null
      if (linkAccount) messages.push(msg('info', 'ACCOUNT_LINKED', email ?? ''))
      plan.rows.push({
        ...base,
        action: adds.length > 0 || moveGroup || linkAccount ? 'UPDATE' : 'UNCHANGED',
        payload: {
          kind: 'person',
          existingId: String(existing.id),
          linkAccount,
          name,
          email,
          group,
          moveGroup,
          moduleIds: adds,
        },
      })
      continue
    }
    plan.rows.push({
      ...base,
      action: 'CREATE',
      payload: {
        kind: 'person',
        existingId: null,
        linkAccount: false,
        name,
        email,
        group,
        moveGroup: group !== null,
        moduleIds,
      },
    })
  }
  return plan
}

function findOtherGroupSheet(source: ImportSource, peopleSheet: string) {
  const others: ImportSource = {
    ...source,
    sheets: source.sheets.filter((s) => s.name !== peopleSheet),
  }
  try {
    return findSheet(others, GROUP_COLUMNS, 'name')
  } catch {
    return null
  }
}

/** Groups first (so people can join them), then people; one transaction for the whole UAT. */
export async function applyUat(
  pool: Pool,
  c: Context<AppEnv>,
  project: { id: string },
  runId: string,
  rows: PlannedRow<UatPayload>[],
) {
  const uat = await loadUat(pool, project.id, runId)
  const defaultUntil =
    uat.ends_at && new Date(uat.ends_at).getTime() > Date.now()
      ? new Date(uat.ends_at).toISOString()
      : new Date(Date.now() + 30 * 86_400_000).toISOString()
  await withTransaction(pool, async (conn) => {
    const groupIds = new Map<string, string>()
    for (const g of await select<{ id: string; name: string; table_number: number | null }>(
      conn,
      'SELECT id, name, table_number FROM workshop_tables WHERE run_id = ?',
      [runId],
    )) {
      const number = g.table_number === null ? null : Number(g.table_number)
      groupIds.set(groupKey(g.name, number), String(g.id))
      groupIds.set(`n:${plain(g.name)}`, String(g.id))
    }
    for (const { payload, action } of rows) {
      if (payload?.kind !== 'group' || (action !== 'CREATE' && action !== 'UPDATE')) continue
      let id = payload.existingId
      if (!id) {
        id = await insertGroup(
          conn,
          c,
          project.id,
          uat,
          { name: payload.name, table_number: payload.tableNumber, valid_until: defaultUntil },
          payload.moduleIds,
        )
      } else {
        if (payload.rename) {
          await execute(conn, 'UPDATE workshop_tables SET name = ? WHERE id = ?', [
            payload.name,
            id,
          ])
        }
        for (const moduleId of payload.moduleIds) {
          await execute(
            conn,
            'INSERT IGNORE INTO workshop_table_modules (table_id, module_id) VALUES (?, ?)',
            [id, moduleId],
          )
        }
      }
      groupIds.set(groupKey(payload.name, payload.tableNumber), id)
      groupIds.set(`n:${plain(payload.name)}`, id)
    }
    for (const { payload, action } of rows) {
      if (payload?.kind !== 'person' || (action !== 'CREATE' && action !== 'UPDATE')) continue
      const groupId = payload.group ? (groupIds.get(payload.group) ?? null) : null
      let memberId = payload.existingId
      if (!memberId) {
        memberId = await placeParticipant(conn, c, project.id, runId, {
          name: payload.name,
          email: payload.email,
          ...(groupId ? { group_id: groupId } : {}),
        })
      } else {
        if (payload.linkAccount && payload.email) {
          const person = await findOrCreatePerson(conn, c, {
            email: payload.email,
            display_name: payload.name,
          })
          await ensureProjectTask(conn, c, project.id, person.userId)
          await execute(conn, 'UPDATE workshop_table_members SET user_id = ? WHERE id = ?', [
            person.userId,
            memberId,
          ])
        }
        if (payload.moveGroup && groupId) {
          await execute(conn, 'UPDATE workshop_table_members SET table_id = ? WHERE id = ?', [
            groupId,
            memberId,
          ])
        }
      }
      for (const moduleId of payload.moduleIds) {
        await execute(
          conn,
          'INSERT IGNORE INTO uat_feature_people (member_id, module_id) VALUES (?, ?)',
          [memberId, moduleId],
        )
      }
    }
  })
}

// ================================================================================ accounts

export interface AccountPayload {
  existingId: string | null
  name: string | null
  email: string
  /** null = leave the role as it is. */
  role: 'ADMIN' | 'NONE' | null
}

function roleOf(text: string | undefined): 'SUPER_ADMIN' | 'ADMIN' | 'NONE' | null | 'unknown' {
  const value = plain(text)
  if (!value) return null
  if (value === 'super admin' || value === 'superadmin' || value === 'super_admin') {
    return 'SUPER_ADMIN'
  }
  if (value === 'admin' || value === 'administrator') return 'ADMIN'
  if (['pengguna', 'user', 'pengguna uat', 'none', 'tanpa peran', 'tidak ada'].includes(value)) {
    return 'NONE'
  }
  return 'unknown'
}

/**
 * Website accounts from a sheet (Super Admin, ADR 0022): new people get an account without a
 * password (activated later with a link); existing ones may get a new name or switch between
 * Admin and Pengguna. Super Admins are never created or changed from a file.
 */
export async function planAccounts(
  pool: Pool,
  source: ImportSource,
): Promise<Plan<AccountPayload>> {
  const sheet = findSheet(source, ACCOUNT_COLUMNS, 'email')
  const emails = sheet.rows
    .map((r) => r.values.email?.trim().toLowerCase())
    .filter((e): e is string => !!e)
  const existing = new Map<
    string,
    { id: string; display_name: string; role: string | null; auth_provider: string }
  >()
  for (let i = 0; i < emails.length; i += 500) {
    const chunk = emails.slice(i, i + 500)
    const rows = await select<{
      id: string
      email: string
      display_name: string
      auth_provider: string
      role: string | null
    }>(
      pool,
      `SELECT u.id, u.email, u.display_name, u.auth_provider,
              (SELECT r.role_code FROM user_system_roles r
                WHERE r.user_id = u.id AND r.role_code IN ('SUPER_ADMIN', 'ADMIN')
                ORDER BY r.role_code = 'SUPER_ADMIN' DESC LIMIT 1) AS role
         FROM users u WHERE u.email IN (${chunk.map(() => '?').join(', ')})`,
      chunk,
    )
    for (const row of rows) existing.set(row.email.toLowerCase(), { ...row, id: String(row.id) })
  }
  const plan: Plan<AccountPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }
  const seen = new Set<string>()
  for (const { row, values } of sheet.rows) {
    const messages: TransferMessage[] = []
    const base = {
      sheet: sheet.sheet,
      row,
      label: [values.name, values.email].filter(Boolean).join(' · ') || '-',
      messages,
      fileCells: [],
    }
    const parsed = emailSchema.safeParse(values.email?.trim() ?? '')
    if (!parsed.success) {
      plan.rows.push({
        ...base,
        action: 'ERROR',
        messages: [msg('error', 'INVALID_EMAIL', values.email ?? '-')],
      })
      continue
    }
    const email = parsed.data
    if (seen.has(email)) {
      plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'DUPLICATE_IN_FILE')] })
      continue
    }
    seen.add(email)
    const name = values.name?.trim().slice(0, 200) || null
    let role = roleOf(values.role)
    if (role === 'unknown') {
      messages.push(msg('warning', 'UNKNOWN_ROLE', values.role))
      role = null
    }
    const before = existing.get(email)
    if (before?.auth_provider === 'WORKSHOP') {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'NOT_A_PERSON')] })
      continue
    }
    if (role === 'SUPER_ADMIN' && before?.role !== 'SUPER_ADMIN') {
      messages.push(msg('warning', 'SUPER_ADMIN_MANUAL'))
      role = null
    }
    if (before) {
      if (before.role === 'SUPER_ADMIN') {
        plan.rows.push({ ...base, action: 'SKIP', messages: [msg('info', 'SUPER_ADMIN')] })
        continue
      }
      const nextRole = role === 'SUPER_ADMIN' ? null : role
      const rename = name !== null && name !== before.display_name
      const reRole = nextRole !== null && nextRole !== (before.role ?? 'NONE')
      plan.rows.push({
        ...base,
        action: rename || reRole ? 'UPDATE' : 'UNCHANGED',
        payload: {
          existingId: before.id,
          name: rename ? name : null,
          email,
          role: reRole ? nextRole : null,
        },
      })
      continue
    }
    if (!name) {
      plan.rows.push({ ...base, action: 'ERROR', messages: [msg('error', 'NAME_REQUIRED')] })
      continue
    }
    plan.rows.push({
      ...base,
      action: 'CREATE',
      payload: { existingId: null, name, email, role: role === 'SUPER_ADMIN' ? 'NONE' : role },
    })
  }
  return plan
}

export async function applyAccount(
  pool: Pool,
  c: Context<AppEnv>,
  actorId: string,
  row: PlannedRow<AccountPayload>,
) {
  const payload = row.payload
  if (!payload) return
  await withTransaction(pool, async (conn: PoolConnection) => {
    let id = payload.existingId
    if (!id) {
      const result = await execute(
        conn,
        `INSERT INTO users (display_name, email, password_hash, auth_provider, preferred_locale)
         VALUES (?, ?, NULL, 'LOCAL', 'id')`,
        [payload.name, payload.email],
      )
      id = insertedId(result)
    } else if (payload.name) {
      await execute(conn, 'UPDATE users SET display_name = ? WHERE id = ?', [payload.name, id])
    }
    if (payload.role) {
      await execute(
        conn,
        "DELETE FROM user_system_roles WHERE user_id = ? AND role_code IN ('SUPER_ADMIN', 'ADMIN')",
        [id],
      )
      if (payload.role === 'ADMIN') {
        await execute(
          conn,
          'INSERT INTO user_system_roles (user_id, role_code, granted_by) VALUES (?, ?, ?)',
          [id, 'ADMIN', actorId],
        )
      }
      // A role taken away takes effect at once.
      if (payload.existingId && payload.role === 'NONE') await revokeUserSessions(conn, id)
    }
    await writeAudit(conn, c, {
      projectId: null,
      entityType: 'user',
      entityId: id,
      action: payload.existingId ? 'UPDATE' : 'CREATE',
      newValues: {
        source: 'import',
        ...(payload.name ? { display_name: payload.name } : {}),
        ...(payload.existingId ? {} : { email: payload.email }),
        ...(payload.role ? { system_role: payload.role } : {}),
      },
    })
  })
}
