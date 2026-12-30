import {
  DEV_ITEM_COLUMNS,
  DEV_WORKBOOK_TERMS,
  devCodeFromText,
  devItemCode,
  devPercent,
  devTargetText,
  parseDevDate,
  parseDevPercent,
  TRANSFER_SHEETS,
  transferSheet,
  type DevItemKey,
  type DevPriority,
  type DevStage,
  type DevStatus,
  type Locale,
  type TabularSheet,
  type TransferMessage,
  type TransferRecord,
} from '@testboard/shared'
import { select, withTransaction } from '../db/tx.js'
import { listDevItems, linkedModules, storedItems, todayWib } from '../development/service.js'
import {
  insertDevItem,
  setDevItemModules,
  updateDevItem,
  type DevItemFields,
} from '../development/write.js'
import { writeAudit } from '../lib/audit.js'
import type { ExportProject } from './export.js'
import { findSheet, type ImportContext, type Plan, type PlannedRow } from './import-project.js'

/**
 * Pengembangan in Excel (ADR 0029): the team's progress workbook is read as it is (its own
 * headers, its own words for Tahap and Status), the ID column finds the row again, and a
 * download writes the same columns plus the linked features.
 */

// ------------------------------------------------------------------------------ download

export async function devItemSheet(
  pool: ImportContext['pool'],
  project: ExportProject,
  locale: Locale,
): Promise<{ sheet: TabularSheet; count: number }> {
  const items = await listDevItems(pool, project.id)
  const records: TransferRecord<DevItemKey>[] = items.map((item) => ({
    code: item.code,
    phase: item.phase_label,
    title: item.title,
    release: item.release_label,
    owner: item.product_owner,
    priority: item.priority ? DEV_WORKBOOK_TERMS.priority[item.priority] : null,
    stage: DEV_WORKBOOK_TERMS.stage[item.stage],
    status: DEV_WORKBOOK_TERMS.status[item.status],
    progress: item.progress_pct,
    target: item.target_text,
    dev_pct: item.dev_pct,
    qa_pct: devPercent(item, 'qa').value,
    uat_pct: devPercent(item, 'uat').value,
    follow_up: item.follow_up,
    updated_on: item.last_update_on,
    features: item.features.map((f) => `${f.module.module_code} · ${f.module.name}`),
  }))
  return {
    sheet: transferSheet(TRANSFER_SHEETS.devitems, DEV_ITEM_COLUMNS, records, locale),
    count: items.length,
  }
}

// -------------------------------------------------------------------------------- import

export interface DevItemPayload {
  /** The existing item with this ID, or null for a new one. */
  itemId: string | null
  fields: DevItemFields
  /** Only what differs from the stored item. */
  changes: Partial<DevItemFields>
  /** The features afterwards; null leaves them as they are. */
  moduleIds: string[] | null
}

const msg = (level: TransferMessage['level'], code: string, value?: string): TransferMessage =>
  value === undefined ? { level, code } : { level, code, value }

/** The feature code at the start of a line ("VLN · Lowongan Kerja" -> VLN). */
const featureCodeOf = (line: string) =>
  /^([A-Za-z0-9][A-Za-z0-9_.-]{0,39})(?=\s|$|·|-|\()/.exec(line.trim())?.[1]?.toUpperCase() ?? null

export async function planDevItems(ctx: ImportContext): Promise<Plan<DevItemPayload>> {
  const read = findSheet(ctx.source, DEV_ITEM_COLUMNS, 'code')
  const [existing, links, shown, modules] = await Promise.all([
    storedItems(ctx.pool, ctx.project.id),
    linkedModules(ctx.pool, ctx.project.id),
    listDevItems(ctx.pool, ctx.project.id),
    select<{ id: string; module_code: string }>(
      ctx.pool,
      'SELECT id, module_code FROM modules WHERE project_id = ?',
      [ctx.project.id],
    ),
  ])
  const moduleByCode = new Map(modules.map((m) => [m.module_code.toUpperCase(), String(m.id)]))
  const shownByCode = new Map(shown.map((item) => [item.code.toUpperCase(), item]))
  const has = (key: DevItemKey) => read.columns.has(key)
  const seen = new Set<string>()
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
    if (!before && !values.title) {
      fail('DEV_TITLE_REQUIRED')
      continue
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
    const current = shownByCode.get(code)
    if (current) {
      const qaShown = devPercent(current, 'qa')
      const uatShown = devPercent(current, 'uat')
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

    let moduleIds: string[] | null = null
    if (has('features') && values.features) {
      const ids: string[] = []
      for (const line of values.features.split(/\r?\n|;/).filter((l) => l.trim())) {
        const featureCode = featureCodeOf(line)
        const id = featureCode ? moduleByCode.get(featureCode) : undefined
        if (id) ids.push(id)
        else messages.push(msg('warning', 'UNKNOWN_FEATURE', featureCode ?? line.trim()))
      }
      moduleIds = [...new Set(ids)]
    }

    const given: Partial<DevItemFields> = {
      code,
      ...(values.title ? { title: values.title.trim().slice(0, 255) } : {}),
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

    if (!before) {
      const fields: DevItemFields = {
        code,
        title: given.title ?? code,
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
        label,
        messages,
        fileCells: [],
        payload: { itemId: null, fields, changes: fields, moduleIds: moduleIds ?? [] },
      })
      continue
    }

    const changes: Partial<DevItemFields> = {}
    for (const [key, value] of Object.entries(given) as [keyof DevItemFields, unknown][]) {
      if (key === 'code') continue
      if ((before as unknown as Record<string, unknown>)[key] !== value) {
        ;(changes as Record<string, unknown>)[key] = value
      }
    }
    const linked = [...(links.get(before.id) ?? [])].sort()
    const sameLinks =
      moduleIds === null ||
      (moduleIds.length === linked.length &&
        [...moduleIds].sort().every((id, i) => id === linked[i]))
    const unchanged = Object.keys(changes).length === 0 && sameLinks
    plan.rows.push({
      sheet: read.sheet,
      row,
      action: unchanged ? 'UNCHANGED' : 'UPDATE',
      label: `${before.code} · ${given.title ?? before.title}`,
      messages,
      fileCells: [],
      payload: {
        itemId: before.id,
        fields: { ...before, ...changes } as DevItemFields,
        changes,
        moduleIds: sameLinks ? null : moduleIds,
      },
    })
  }
  return plan
}

export async function applyDevItem(ctx: ImportContext, row: PlannedRow<DevItemPayload>) {
  const payload = row.payload
  if (!payload) return
  await withTransaction(ctx.pool, async (conn) => {
    let itemId = payload.itemId
    if (itemId) {
      await updateDevItem(conn, ctx.project.id, itemId, ctx.userId, payload.changes)
    } else {
      itemId = await insertDevItem(conn, ctx.project.id, ctx.userId, payload.fields)
    }
    if (payload.moduleIds !== null) await setDevItemModules(conn, itemId, payload.moduleIds)
    await writeAudit(conn, ctx.c, {
      projectId: ctx.project.id,
      entityType: 'dev_item',
      entityId: itemId,
      action: payload.itemId ? 'UPDATE' : 'CREATE',
      newValues: {
        source: 'import',
        ...payload.changes,
        ...(payload.moduleIds !== null ? { module_ids: payload.moduleIds } : {}),
      },
    })
  })
}
