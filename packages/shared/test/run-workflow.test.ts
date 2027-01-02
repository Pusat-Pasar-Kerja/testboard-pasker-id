import { describe, expect, it } from 'vitest'
import {
  BLOCK_REASONS,
  bugReportingSettingsSchema,
  canTransitionRun,
  executionCreateSchema,
  isProblemResult,
  publicBugReportSchema,
  RUN_STATUSES,
  workshopMemberAddSchema,
  workshopResultSchema,
} from '../src/index.js'

describe('run lifecycle', () => {
  it('allows only the documented transitions', () => {
    const allowed = RUN_STATUSES.flatMap((from) =>
      RUN_STATUSES.filter((to) => canTransitionRun(from, to)).map((to) => `${from}->${to}`),
    )
    expect(allowed).toEqual([
      'PLANNED->ACTIVE',
      'ACTIVE->COMPLETED',
      'COMPLETED->ACTIVE',
      'COMPLETED->LOCKED',
    ])
  })
})

describe('execution schema (doc 02)', () => {
  const fieldOf = (input: unknown) => {
    const result = executionCreateSchema.safeParse(input)
    return result.success ? null : result.error.issues.map((i) => i.path.join('.'))
  }

  it('requires the actual result and evidence for FAILED and a reason for BLOCKED/SKIPPED', () => {
    const proof = [{ file_id: '7' }]
    expect(fieldOf({ result_status: 'FAILED', evidence: proof })).toEqual(['actual_result'])
    expect(fieldOf({ result_status: 'FAILED', actual_result: '   ', evidence: proof })).toEqual([
      'actual_result',
    ])
    // Owner's choice (2 Dec 2026): a "Tidak Sesuai" result always has a photo or file.
    expect(fieldOf({ result_status: 'FAILED', actual_result: 'Tombol diam' })).toEqual(['evidence'])
    expect(fieldOf({ result_status: 'BLOCKED' })).toEqual(['notes'])
    expect(fieldOf({ result_status: 'SKIPPED', notes: 'Ditunda' })).toBeNull()
    expect(fieldOf({ result_status: 'PASSED' })).toBeNull()
  })

  it('never accepts NOT_RUN as a recorded attempt and rejects duplicate step numbers', () => {
    expect(fieldOf({ result_status: 'NOT_RUN' })).not.toBeNull()
    expect(
      fieldOf({
        result_status: 'PASSED',
        step_results: [
          { step_number: 1, result_status: 'PASSED' },
          { step_number: 1, result_status: 'FAILED' },
        ],
      }),
    ).toEqual(['step_results'])
  })

  it('needs evidence for a page that shows an error, not for the other reasons', () => {
    const blocked = { result_status: 'BLOCKED', notes: 'Alasan' }
    expect(fieldOf({ ...blocked, block_reason: 'PAGE' })).toEqual(['evidence'])
    expect(fieldOf({ ...blocked, block_reason: 'PAGE', evidence: [{ file_id: '7' }] })).toBeNull()
    for (const reason of ['DATA', 'STEPS', 'OTHER', null]) {
      expect(fieldOf({ ...blocked, block_reason: reason })).toBeNull()
    }
    expect(fieldOf({ ...blocked, block_reason: 'LAINNYA' })).toEqual(['block_reason'])
  })
})

describe('what goes into Bug Reporting by itself (ADR 0033)', () => {
  it('is every "Tidak Sesuai", and "Tidak Bisa Dicoba" when the page shows an error', () => {
    expect(isProblemResult('FAILED')).toBe(true)
    expect(BLOCK_REASONS.filter((reason) => isProblemResult('BLOCKED', reason))).toEqual(['PAGE'])
    expect(isProblemResult('BLOCKED')).toBe(false)
    // The reason belongs to "Tidak Bisa Dicoba" only.
    expect(isProblemResult('PASSED', 'PAGE')).toBe(false)
    expect(isProblemResult('SKIPPED', 'PAGE')).toBe(false)
  })

  it('asks the same of a table card', () => {
    const errorsOf = (input: unknown) => {
      const result = workshopResultSchema.safeParse(input)
      return result.success ? null : result.error.issues.map((i) => i.path.join('.'))
    }
    expect(errorsOf({ result_status: 'BLOCKED', block_reason: 'PAGE' })).toEqual(['evidence'])
    expect(errorsOf({ result_status: 'BLOCKED', block_reason: 'DATA' })).toBeNull()
    expect(errorsOf({ result_status: 'FAILED', same_as_defect_id: '9' })).toEqual(['evidence'])
    // A name of spaces is no name; the server asks for one.
    expect(workshopResultSchema.parse({ result_status: 'PASSED', tester_name: '  ' })).toEqual({
      result_status: 'PASSED',
      tester_name: null,
    })
    expect(workshopMemberAddSchema.safeParse({ name: '  ' }).success).toBe(false)
    expect(workshopMemberAddSchema.parse({ name: ' Bu Sri ' })).toEqual({ name: 'Bu Sri' })
  })
})

describe('the public report form (ADR 0033)', () => {
  const report = {
    title: 'Tombol lamar diam',
    description: 'Setelah ditekan tidak terjadi apa-apa.',
    consent: true,
    files: [{ file_id: '5', claim: 'x'.repeat(43) }],
  }

  it('takes a feature by its id, or none for "Tidak Tahu / Lainnya"', () => {
    expect(publicBugReportSchema.parse({ ...report, module_id: '12' }).module_id).toBe('12')
    expect(publicBugReportSchema.parse({ ...report, module_id: null }).module_id).toBeNull()
    expect(publicBugReportSchema.parse(report).module_id).toBeUndefined()
    expect(publicBugReportSchema.safeParse({ ...report, module_id: 'LOKER' }).success).toBe(false)
  })

  it('keeps the ticked features apart: chosen, none, or never chosen', () => {
    const settings = { is_public: true, public_fields: [], accept_reports: true }
    const features = (report_features?: unknown) =>
      bugReportingSettingsSchema.parse({ ...settings, report_features }).report_features
    expect(features(['3', '4'])).toEqual(['3', '4'])
    expect(features([])).toEqual([])
    expect(features()).toBeUndefined()
  })
})
