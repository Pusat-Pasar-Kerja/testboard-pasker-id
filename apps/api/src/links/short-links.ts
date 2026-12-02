import { makeShortCode, SECRET_CODE_LENGTH, type ShortLinkKind } from '@testboard/shared'
import { randomInt } from 'node:crypto'
import { execute, isDuplicateKey, select, selectOne, type Db } from '../db/tx.js'

/**
 * Short links (ADR 0026): one code per thing that is shared, made the first time it is asked
 * for and never changed afterwards, so printed QR codes keep working.
 */
export interface ShortLinkRow {
  id: string
  code: string
  kind: ShortLinkKind
  project_id: string
  target_id: string
  target_key: string
}

export const newShortCode = () => makeShortCode(randomInt)
/** Ten characters for secret links (activation, reset): about 2^49 possibilities. */
export const newSecretCode = () => makeShortCode(randomInt, SECRET_CODE_LENGTH)

export interface ShortLinkTarget {
  kind: ShortLinkKind
  projectId: string
  targetId: string
  /** Table cards: the card code the link was made for (a new code needs a new link). */
  targetKey?: string
}

async function existing(db: Db, target: ShortLinkTarget) {
  return selectOne<{ code: string }>(
    db,
    'SELECT code FROM short_links WHERE kind = ? AND target_id = ? AND target_key = ?',
    [target.kind, target.targetId, target.targetKey ?? ''],
  )
}

/** The code of a target's short link, made on first use. */
export async function shortLinkFor(
  db: Db,
  target: ShortLinkTarget,
  userId: string | null,
): Promise<string> {
  const found = await existing(db, target)
  if (found) return found.code
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = newShortCode()
    try {
      await execute(
        db,
        `INSERT INTO short_links (code, kind, project_id, target_id, target_key, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [code, target.kind, target.projectId, target.targetId, target.targetKey ?? '', userId],
      )
      return code
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      // Either the code was taken (try another) or someone made this link meanwhile.
      const made = await existing(db, target)
      if (made) return made.code
    }
  }
  throw new Error('No free short code found')
}

/**
 * Codes for many targets of one kind at once (file links in an export, table cards), by
 * target id. A table card's link belongs to its current card code (`key`).
 */
export async function shortLinksFor(
  db: Db,
  kind: ShortLinkKind,
  projectId: string,
  targets: { id: string; key?: string }[],
  userId: string | null,
): Promise<Map<string, string>> {
  const codes = new Map<string, string>()
  const wanted = new Map(targets.map((t) => [String(t.id), t.key ?? '']))
  const ids = [...wanted.keys()]
  for (let i = 0; i < ids.length; i += 500) {
    const part = ids.slice(i, i + 500)
    const rows = await select<{ code: string; target_id: string; target_key: string }>(
      db,
      `SELECT code, target_id, target_key FROM short_links
        WHERE kind = ? AND target_id IN (${part.map(() => '?').join(', ')})`,
      [kind, ...part],
    )
    for (const row of rows) {
      const id = String(row.target_id)
      if (wanted.get(id) === row.target_key) codes.set(id, row.code)
    }
  }
  for (const [id, key] of wanted) {
    if (codes.has(id)) continue
    codes.set(id, await shortLinkFor(db, { kind, projectId, targetId: id, targetKey: key }, userId))
  }
  return codes
}

export async function shortLinkByCode(db: Db, code: string): Promise<ShortLinkRow | null> {
  return selectOne<ShortLinkRow>(
    db,
    'SELECT id, code, kind, project_id, target_id, target_key FROM short_links WHERE code = ?',
    [code],
  )
}

/** Links of something that is gone (a deleted UAT) stop working. */
export async function removeShortLinks(db: Db, kind: ShortLinkKind, targetId: string) {
  await execute(db, 'DELETE FROM short_links WHERE kind = ? AND target_id = ?', [kind, targetId])
}
