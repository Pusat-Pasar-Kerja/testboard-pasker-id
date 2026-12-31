import {
  compareDevRows,
  DEV_ITEM_COLUMNS,
  DEV_WORKBOOK_TERMS,
  devCodeFromText,
  devItemCode,
  devPercent,
  devTargetText,
  featureNameKey,
  parseDevDate,
  parseDevPercent,
  TRANSFER_SHEETS,
  transferSheet,
  type DevFeatureDto,
  type DevItemKey,
  type DevPriority,
  type DevStage,
  type DevStatus,
  type Locale,
  type TabularSheet,
  type TransferMessage,
  type TransferRecord,
} from '@testboard/shared'
import { execute, insertedId, selectOne, withTransaction } from '../db/tx.js'
import { listDevFeatures, storedRows, todayWib } from '../development/service.js'
import {
  featureLookup,
  freeFeatureCode,
  insertDevRow,
  updateDevRow,
  type DevRowFields,
} from '../development/write.js'
import { writeAudit } from '../lib/audit.js'
import type { ExportProject } from './export.js'
import { findSheet, type ImportContext, type Plan, type PlannedRow } from './import-project.js'

/**
 * Pengembangan in Excel (ADR 0029, ADR 0030): the team's progress workbook is read as it is
 * (its own headers, its own words for Tahap and Status). The ID column finds a row again; a new
 * row finds its Fitur by name (upper and lower case and spaces do not count), and a name that
 * no Fitur has becomes a new Fitur in "Belum Masuk Fase". A download writes the same columns
 * plus the code of each row's Fitur.
 */

// ------------------------------------------------------------------------------ download

export async function devItemSheet(
  pool: ImportContext['pool'],
  project: ExportProject,
  locale: Locale,
): Promise<{ sheet: TabularSheet; count: number }> {
  const features = await listDevFeatures(pool, project.id)
  const rows = features
    .flatMap((feature) => feature.rows.map((row) => ({ feature, row })))
    .sort((a, b) => compareDevRows(a.row, b.row))
  const records: TransferRecord<DevItemKey>[] = rows.map(({ feature, row }) => ({
    code: row.code,
    phase: row.phase_label,
    title: feature.module.name,
    release: row.release_label,
    owner: row.product_owner,
    priority: row.priority ? DEV_WORKBOOK_TERMS.priority[row.priority] : null,
    stage: DEV_WORKBOOK_TERMS.stage[row.stage],
    status: DEV_WORKBOOK_TERMS.status[row.status],
    progress: row.progress_pct,
    target: row.target_text,
    dev_pct: row.dev_pct,
    qa_pct: devPercent(row, feature.tests, 'qa').value,
    uat_pct: devPercent(row, feature.tests, 'uat').value,
    follow_up: row.follow_up,
    updated_on: row.last_update_on,
    feature_code: feature.module.module_code,
  }))
  return {
    sheet: transferSheet(TRANSFER_SHEETS.devitems, DEV_ITEM_COLUMNS, records, locale),
    count: records.length,
  }
}

// -------------------------------------------------------------------------------- import

/** The Fitur a row goes to: one that exists, or a new one this import records. */
export type DevFeatureTarget =
  | { kind: 'existing'; id: string; module_code: string; name: string }
  | { kind: 'new'; module_code: string; name: string }

export interface DevItemPayload {
  /** The existing row with this ID, or null for a new one. */
  rowId: string | null
  feature: DevFeatureTarget
  /** Every field except module_id, which comes from the Fitur. */
  fields: Omit<DevRowFields, 'module_id'>
  /** Only what differs from the stored row. */
  changes: Partial<Omit<DevRowFields, 'module_id'>>
  /** The row moves to another Fitur (or gets its first). */
  moves: boolean
}

const msg = (level: TransferMessage['level'], code: string, value?: string): TransferMessage =>
  value === undefined ? { level, code } : { level, code, value }

/** The Fitur code at the start of a cell ("VLN · Lowongan Kerja" -> VLN). */
const featureCodeOf = (line: string) =>
  /^([A-Za-z0-9][A-Za-z0-9_.-]{0,39})(?=\s|$|·|-|\()/.exec(line.trim())?.[1]?.toUpperCase() ?? null

export async function planDevItems(ctx: ImportContext): Promise<Plan<DevItemPayload>> {
  const read = findSheet(ctx.source, DEV_ITEM_COLUMNS, 'code')
  const [existing, shown, lookup] = await Promise.all([
    storedRows(ctx.pool, ctx.project.id),
    listDevFeatures(ctx.pool, ctx.project.id),
    featureLookup(ctx.pool, ctx.project.id),
  ])
  const featureById = new Map<string, DevFeatureDto>(shown.map((f) => [f.module.id, f]))
  const has = (key: DevItemKey) => read.columns.has(key)
  const seen = new Set<string>()
  // New Fitur of this file, by name: rows with the same new name share one Fitur.
  const planned = new Map<string, { module_code: string; name: string }>()
  const takenCodes = new Set(lookup.byCode.keys())
  const plan: Plan<DevItemPayload> = { rows: [], files: { linked: 0, inZip: 0, missing: 0 } }

  for (const { row, values } of read.rows) {
    const messages: TransferMessage[] = []
    const label = [values.code, values.title].filter(Boolean).join(' · ') || `#${row}`
    const fail = (code: string, value?: string) =>
      plan.rows.push({
        sheet: read.sheet,
        row,
        action: 'ERROR',
        label,
        messages: [msg('error', code, value)],
        fileCells: [],
      })

    if (!values.code) {
      fail('DEV_CODE_REQUIRED')
      continue
    }
    const code = devItemCode(values.code)
    if (!code) {
      fail('INVALID_CODE', values.code)
      continue
    }
    if (seen.has(code)) {
      fail('DUPLICATE_IN_FILE', code)
      continue
    }
    seen.add(code)
    const before = existing.get(code) ?? null
    const title = values.title?.replace(/\s+/g, ' ').trim().slice(0, 255) || null
    const givenCode =
      has('feature_code') && values.feature_code ? featureCodeOf(values.feature_code) : null

    // ---- Which Fitur: the code in the file, the row's own Fitur, then the name.
    let feature: DevFeatureTarget | null = null
    const existingFeature = (f: { id: string; module_code: string; name: string }) =>
      ({ kind: 'existing', ...f }) as const
    if (givenCode) {
      const found = lookup.byCode.get(givenCode)
      if (found) feature = existingFeature(found)
      else {
        const name = title ?? givenCode
        const key = featureNameKey(name)
        const again = planned.get(key)
        if (again && again.module_code !== givenCode) {
          fail('FEATURE_CODE_CLASH', again.module_code)
          continue
        }
        if (!again) {
          planned.set(key, { module_code: givenCode, name })
          takenCodes.add(givenCode)
        }
        feature = { kind: 'new', module_code: givenCode, name: again?.name ?? name }
      }
    } else if (before?.module_id && featureById.has(before.module_id)) {
      const own = featureById.get(before.module_id)!
      feature = existingFeature(own.module)
    } else if (title) {
      const key = featureNameKey(title)
      const found = lookup.byName.get(key)
      if (found) feature = existingFeature(found)
      else {
        let next = planned.get(key)
        if (!next) {
          next = { module_code: freeFeatureCode(code, takenCodes), name: title.slice(0, 200) }
          planned.set(key, next)
          takenCodes.add(next.module_code)
        }
        feature = { kind: 'new', ...next }
      }
    }
    if (!feature) {
      fail('DEV_TITLE_REQUIRED')
      continue
    }
    if (feature.kind === 'new') messages.push(msg('info', 'NEW_FEATURE', feature.name))
    else if (title && title !== feature.name) {
      messages.push(msg('info', 'NAME_DIFFERS', feature.name))
    }

    /** A text column: undefined keeps the stored value, null clears it. */
    const text = (key: DevItemKey, max: number): string | null | undefined =>
      has(key) ? (values[key]?.trim().slice(0, max) ?? null) || null : undefined
    const choice = <T extends string>(
      key: 'priority' | 'stage' | 'status',
      unknown: string,
    ): T | undefined => {
      const value = values[key]
      if (!has(key) || !value) return undefined
      const found = devCodeFromText(key, value) as T | null
      if (!found) messages.push(msg('warning', unknown, value))
      return found ?? undefined
    }
    const percent = (key: 'progress' | 'dev_pct' | 'qa_pct' | 'uat_pct') => {
      if (!has(key)) return undefined
      const parsed = parseDevPercent(values[key])
      if (parsed === 'INVALID') {
        messages.push(msg('warning', 'BAD_PERCENT', values[key]))
        return undefined
      }
      return parsed
    }

    const priority = choice<DevPriority>('priority', 'UNKNOWN_PRIORITY')
    const stage = choice<DevStage>('stage', 'UNKNOWN_STAGE')
    const status = choice<DevStatus>('status', 'UNKNOWN_STATUS')
    const progress = percent('progress')
    const devPct = percent('dev_pct')
    let qaPct = percent('qa_pct')
    let uatPct = percent('uat_pct')

    // A QA % or UAT % that comes from the test results is not taken from the file (the
    // download shows it, so importing the download back changes nothing).
    const tests = feature.kind === 'existing' ? featureById.get(feature.id)?.tests : undefined
    if (tests) {
      const qaShown = devPercent(null, tests, 'qa')
      const uatShown = devPercent(null, tests, 'uat')
      const differs =
        (qaShown.auto && qaPct !== undefined && qaPct !== qaShown.value) ||
        (uatShown.auto && uatPct !== undefined && uatPct !== uatShown.value)
      if (differs) messages.push(msg('info', 'PERCENT_AUTO'))
      if (qaShown.auto) qaPct = undefined
      if (uatShown.auto) uatPct = undefined
    }

    let lastUpdate: string | null | undefined
    if (has('updated_on')) {
      if (!values.updated_on) lastUpdate = null
      else {
        lastUpdate = parseDevDate(values.updated_on) ?? undefined
        if (lastUpdate === undefined) messages.push(msg('warning', 'BAD_DATE', values.updated_on))
      }
    }

    const given: Partial<Omit<DevRowFields, 'module_id'>> = {
      code,
      ...(title ? { title } : {}),
      ...(text('phase', 60) !== undefined ? { phase_label: text('phase', 60) ?? null } : {}),
      ...(text('release', 100) !== undefined
        ? { release_label: text('release', 100) ?? null }
        : {}),
      ...(text('owner', 150) !== undefined ? { product_owner: text('owner', 150) ?? null } : {}),
      ...(text('follow_up', 500) !== undefined
        ? { follow_up: text('follow_up', 500) ?? null }
        : {}),
      ...(has('target') ? { target_text: devTargetText(values.target) } : {}),
      ...(has('priority') && !values.priority ? { priority: null } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(stage !== undefined ? { stage } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(progress !== undefined ? { progress_pct: progress } : {}),
      ...(devPct !== undefined ? { dev_pct: devPct } : {}),
      ...(qaPct !== undefined ? { qa_pct: qaPct } : {}),
      ...(uatPct !== undefined ? { uat_pct: uatPct } : {}),
      ...(lastUpdate !== undefined ? { last_update_on: lastUpdate } : {}),
    }
    const rowLabel = `${code} · ${feature.name}`

    if (!before) {
      const fields: Omit<DevRowFields, 'module_id'> = {
        code,
        title: given.title ?? feature.name,
        phase_label: given.phase_label ?? null,
        release_label: given.release_label ?? null,
        product_owner: given.product_owner ?? null,
        priority: given.priority ?? null,
        stage: given.stage ?? 'BACKLOG',
        status: given.status ?? 'TODO',
        progress_pct: given.progress_pct ?? null,
        dev_pct: given.dev_pct ?? null,
        qa_pct: given.qa_pct ?? null,
        uat_pct: given.uat_pct ?? null,
        target_text: given.target_text ?? null,
        follow_up: given.follow_up ?? null,
        last_update_on: has('updated_on') ? (given.last_update_on ?? null) : todayWib(),
      }
      plan.rows.push({
        sheet: read.sheet,
        row,
        action: 'CREATE',
        label: rowLabel,
        messages,
        fileCells: [],
        payload: { rowId: null, feature, fields, changes: fields, moves: true },
      })
      continue
    }

    const changes: Partial<Omit<DevRowFields, 'module_id'>> = {}
    for (const [key, value] of Object.entries(given) as [keyof typeof given, unknown][]) {
      // The row's own copy of its name is never shown, so on its own it is no change.
      if (key === 'code' || key === 'title') continue
      if ((before as unknown as Record<string, unknown>)[key] !== value) {
        ;(changes as Record<string, unknown>)[key] = value
      }
    }
    const moves = feature.kind === 'new' || feature.id !== before.module_id
    if (Object.keys(changes).length > 0 || moves) {
      const name = given.title ?? (moves ? feature.name : before.title)
      if (name !== before.title) changes.title = name
    }
    plan.rows.push({
      sheet: read.sheet,
      row,
      action: Object.keys(changes).length === 0 && !moves ? 'UNCHANGED' : 'UPDATE',
      label: rowLabel,
      messages,
      fileCells: [],
      payload: {
        rowId: before.id,
        feature,
        fields: { ...before, ...changes },
        changes,
        moves,
      },
    })
  }
  return plan
}

export async function applyDevItem(ctx: ImportContext, row: PlannedRow<DevItemPayload>) {
  const payload = row.payload
  if (!payload) return
  await withTransaction(ctx.pool, async (conn) => {
    let moduleId: string
    if (payload.feature.kind === 'existing') moduleId = payload.feature.id
    else {
      // An earlier row of the same file may have recorded this Fitur already.
      const found = await selectOne<{ id: string }>(
        conn,
        'SELECT id FROM modules WHERE project_id = ? AND module_code = ?',
        [ctx.project.id, payload.feature.module_code],
      )
      if (found) moduleId = String(found.id)
      else {
        moduleId = insertedId(
          await execute(
            conn,
            'INSERT INTO modules (project_id, module_code, name) VALUES (?, ?, ?)',
            [ctx.project.id, payload.feature.module_code, payload.feature.name],
          ),
        )
        await writeAudit(conn, ctx.c, {
          projectId: ctx.project.id,
          entityType: 'module',
          entityId: moduleId,
          action: 'CREATE',
          newValues: {
            source: 'import',
            module_code: payload.feature.module_code,
            name: payload.feature.name,
          },
        })
      }
    }
    let rowId = payload.rowId
    if (rowId) {
      await updateDevRow(conn, ctx.project.id, rowId, ctx.userId, {
        ...payload.changes,
        ...(payload.moves ? { module_id: moduleId } : {}),
      })
    } else {
      rowId = await insertDevRow(conn, ctx.project.id, ctx.userId, {
        ...payload.fields,
        module_id: moduleId,
      })
    }
    await writeAudit(conn, ctx.c, {
      projectId: ctx.project.id,
      entityType: 'dev_item',
      entityId: rowId,
      action: payload.rowId ? 'UPDATE' : 'CREATE',
      newValues: {
        source: 'import',
        feature: payload.feature.module_code,
        ...payload.changes,
      },
    })
  })
}
