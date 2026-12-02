import type { FeatureContentsDto, FeatureDeletedDto } from '@testboard/shared'
import type { Context } from 'hono'
import type { PoolConnection } from 'mysql2/promise'
import { execute, select, selectOne, type Db } from '../db/tx.js'
import { writeAudit } from '../lib/audit.js'
import { AppError } from '../lib/errors.js'
import type { AppEnv } from '../types.js'
import { removeScenario, resultsPerScenario } from './scenario.js'

/** One Fase (null: "Belum Masuk Fase"), or every Fase. */
export type FeatureScope = { all: true } | { all: false; cycleId: string | null }

export function featureScope(raw: string): FeatureScope {
  if (raw === 'all') return { all: true }
  return { all: false, cycleId: raw === 'none' ? null : raw }
}

interface CaseRow {
  id: string
  cycle_id: string | null
  case_status: string
}

const inScope = (scope: FeatureScope, cycleId: string | null) =>
  scope.all || (scope.cycleId === null ? cycleId === null : String(cycleId) === scope.cycleId)

async function featureState(db: Db, projectId: string, moduleId: string) {
  const feature = await selectOne<{ id: string; module_code: string; name: string }>(
    db,
    'SELECT id, module_code, name FROM modules WHERE id = ? AND project_id = ?',
    [moduleId, projectId],
  )
  if (!feature) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  const cases = await select<CaseRow>(
    db,
    'SELECT id, cycle_id, case_status FROM test_cases WHERE project_id = ? AND module_id = ?',
    [projectId, moduleId],
  )
  const links = await select<{ cycle_id: string }>(
    db,
    'SELECT cycle_id FROM workshop_features WHERE module_id = ?',
    [moduleId],
  )
  const results = await resultsPerScenario(
    db,
    cases.map((x) => String(x.id)),
  )
  return { feature, cases, links: links.map((l) => String(l.cycle_id)), results }
}

/**
 * Whether deleting in this scope leaves nothing that uses the feature: no scenario (archived
 * ones and the tested ones that get archived count) and no folder in another Fase.
 */
function removesFeature(
  scope: FeatureScope,
  state: Awaited<ReturnType<typeof featureState>>,
): boolean {
  const scenariosLeft = state.cases.some(
    (row) =>
      row.case_status === 'ARCHIVED' ||
      !inScope(scope, row.cycle_id) ||
      (state.results.get(String(row.id)) ?? 0) > 0,
  )
  const foldersLeft = state.links.some((cycleId) => !inScope(scope, cycleId))
  return !scenariosLeft && !foldersLeft
}

/** What deleting the feature from one Fase, or from every Fase, would touch. */
export async function featureContents(
  db: Db,
  projectId: string,
  moduleId: string,
  scope: FeatureScope,
): Promise<FeatureContentsDto> {
  const state = await featureState(db, projectId, moduleId)
  const visible = state.cases.filter((row) => row.case_status !== 'ARCHIVED')
  const count = (rows: CaseRow[]) => ({
    scenarios: rows.length,
    tested: rows.filter((row) => (state.results.get(String(row.id)) ?? 0) > 0).length,
  })
  const others = new Map<string, string | null>()
  for (const cycleId of [...visible.map((row) => row.cycle_id), ...state.links]) {
    if (scope.all || inScope(scope, cycleId)) continue
    others.set(
      cycleId === null ? 'none' : String(cycleId),
      cycleId === null ? null : String(cycleId),
    )
  }
  const ids = [...others.values()].filter((id): id is string => id !== null)
  const titles = new Map(
    ids.length === 0
      ? []
      : (
          await select<{ id: string; title: string }>(
            db,
            `SELECT id, title FROM test_cycles WHERE project_id = ? AND id IN (${ids.map(() => '?').join(', ')})`,
            [projectId, ...ids],
          )
        ).map((row) => [String(row.id), row.title] as const),
  )
  const problems = await selectOne<{ n: number }>(
    db,
    'SELECT COUNT(*) AS n FROM defects WHERE project_id = ? AND module_id = ?',
    [projectId, moduleId],
  )
  return {
    here: count(visible.filter((row) => inScope(scope, row.cycle_id))),
    everywhere: count(visible),
    other_phases: [...others.values()].map((id) => ({
      id,
      title: id === null ? null : (titles.get(id) ?? null),
    })),
    problems: Number(problems?.n ?? 0),
    removes_feature: {
      here: removesFeature(scope, state),
      everywhere: removesFeature({ all: true }, state),
    },
  }
}

/**
 * Delete a feature folder from one Fase or from every Fase (ADR 0028). Untested scenarios in
 * scope go; tested ones are archived with their results, so no UAT result or report changes.
 * A UAT left with nothing of this feature stops listing it. When nothing uses the feature any
 * more, the feature itself goes and its problems move to `problemsTo` or keep no feature.
 */
export async function removeFeature(
  conn: PoolConnection,
  c: Context<AppEnv>,
  projectId: string,
  moduleId: string,
  scope: FeatureScope,
  problemsTo: string | null,
): Promise<FeatureDeletedDto> {
  const locked = await selectOne(
    conn,
    'SELECT id FROM modules WHERE id = ? AND project_id = ? FOR UPDATE',
    [moduleId, projectId],
  )
  if (!locked) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  if (problemsTo !== null) {
    const target = await selectOne(conn, 'SELECT 1 FROM modules WHERE id = ? AND project_id = ?', [
      problemsTo,
      projectId,
    ])
    if (!target || String(problemsTo) === String(moduleId)) {
      throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', [
        { field: 'problems_to', message: 'Feature not found in this project' },
      ])
    }
  }
  const state = await featureState(conn, projectId, moduleId)
  if (!scope.all && scope.cycleId !== null) {
    const cycle = await selectOne(
      conn,
      'SELECT 1 FROM test_cycles WHERE id = ? AND project_id = ?',
      [scope.cycleId, projectId],
    )
    if (!cycle) throw new AppError(404, 'NOT_FOUND', 'Not found.')
  }

  // The UATs that hold scenarios of this feature now, to tidy their feature list afterwards.
  const uats = await select<{ id: string }>(
    conn,
    `SELECT DISTINCT r.id FROM test_runs r
       JOIN test_run_cases rc ON rc.test_run_id = r.id
       JOIN test_cases tc ON tc.id = rc.test_case_id
      WHERE r.project_id = ? AND r.run_kind = 'UAT' AND tc.module_id = ?`,
    [projectId, moduleId],
  )

  const out: FeatureDeletedDto = {
    deleted_scenarios: 0,
    archived_scenarios: 0,
    feature_removed: false,
  }
  for (const row of state.cases) {
    if (row.case_status === 'ARCHIVED' || !inScope(scope, row.cycle_id)) continue
    const done = await removeScenario(conn, c, projectId, String(row.id), { archiveIfTested: true })
    if (done === 'DELETED') out.deleted_scenarios += 1
    if (done === 'ARCHIVED') out.archived_scenarios += 1
  }
  if (scope.all) {
    await execute(conn, 'DELETE FROM workshop_features WHERE module_id = ?', [moduleId])
  } else if (scope.cycleId !== null) {
    await execute(conn, 'DELETE FROM workshop_features WHERE cycle_id = ? AND module_id = ?', [
      scope.cycleId,
      moduleId,
    ])
  }
  // A UAT that no longer has any scenario of this feature stops listing it (and its people).
  for (const uat of uats) {
    const left = await selectOne(
      conn,
      `SELECT 1 FROM test_run_cases rc JOIN test_cases tc ON tc.id = rc.test_case_id
        WHERE rc.test_run_id = ? AND tc.module_id = ? LIMIT 1`,
      [uat.id, moduleId],
    )
    if (left) continue
    await execute(conn, 'DELETE FROM uat_features WHERE run_id = ? AND module_id = ?', [
      uat.id,
      moduleId,
    ])
    await execute(
      conn,
      `DELETE p FROM uat_feature_people p
         JOIN workshop_table_members m ON m.id = p.member_id
        WHERE m.run_id = ? AND p.module_id = ?`,
      [uat.id, moduleId],
    )
    await execute(
      conn,
      `DELETE wtm FROM workshop_table_modules wtm
         JOIN workshop_tables t ON t.id = wtm.table_id
        WHERE t.run_id = ? AND wtm.module_id = ?`,
      [uat.id, moduleId],
    )
  }

  const stillUsed = await selectOne(
    conn,
    `SELECT (SELECT COUNT(*) FROM test_cases WHERE module_id = ?)
          + (SELECT COUNT(*) FROM workshop_features WHERE module_id = ?) AS n`,
    [moduleId, moduleId],
  )
  if (Number((stillUsed as { n: number } | null)?.n ?? 0) === 0) {
    await execute(conn, 'UPDATE defects SET module_id = ? WHERE project_id = ? AND module_id = ?', [
      problemsTo,
      projectId,
      moduleId,
    ])
    await execute(conn, 'DELETE FROM modules WHERE id = ? AND project_id = ?', [
      moduleId,
      projectId,
    ])
    out.feature_removed = true
  }
  await writeAudit(conn, c, {
    projectId,
    entityType: 'module',
    entityId: String(moduleId),
    action: 'DELETE',
    oldValues: { module_code: state.feature.module_code, name: state.feature.name },
    newValues: {
      scope: scope.all ? 'all' : (scope.cycleId ?? 'none'),
      ...out,
      problems_to: out.feature_removed ? problemsTo : undefined,
    },
  })
  return out
}
