import { describe, expect, it } from 'vitest'
import {
  bulkChangeProblem,
  bulkCreateReasonOf,
  bulkReasonOf,
  dateFromCell,
  dateTimeFromCell,
  featureCodesOf,
  prepareBulkRows,
  statusFromCell,
} from './bulk-lists.js'

/**
 * The rules the API and the demo share for bulk actions (ADR 0032): how a pasted row is read,
 * and how a refusal of a single action is named in the report.
 */
describe('reading pasted cells', () => {
  it('knows status words in both languages and leaves unknown words for the check', () => {
    expect(statusFromCell('Berjalan')).toBe('ACTIVE')
    expect(statusFromCell(' selesai ')).toBe('COMPLETED')
    expect(statusFromCell('Planned')).toBe('PLANNED')
    expect(statusFromCell('')).toBeUndefined()
    expect(statusFromCell('ditunda')).toBe('DITUNDA')
  })

  it('reads dates day first, as written in Indonesia, and Excel serial numbers', () => {
    expect(dateFromCell('2027-02-01')).toBe('2027-02-01')
    expect(dateFromCell('1/2/2027')).toBe('2027-02-01')
    expect(dateFromCell('01.02.2027')).toBe('2027-02-01')
    expect(dateFromCell('46419')).toBe('2027-02-01')
    expect(dateFromCell('31/02/2027')).toBeNull()
    expect(dateFromCell('besok')).toBeNull()
    expect(dateFromCell(' ')).toBeUndefined()
  })

  it('reads a time as Jakarta time', () => {
    expect(dateTimeFromCell('01/02/2027 09.30')).toBe('2027-02-01T02:30:00.000Z')
    expect(dateTimeFromCell('2027-02-01')).toBe('2027-01-31T17:00:00.000Z')
    expect(dateTimeFromCell('46419.5')).toBe('2027-02-01T05:00:00.000Z')
    expect(dateTimeFromCell('01/02/2027 25.00')).toBeNull()
  })

  it('splits Fitur codes on commas, semicolons, spaces and line breaks, once each', () => {
    expect(featureCodesOf('KH-1, KH-2;KH-3 KH-1\nKH-4')).toEqual(['KH-1', 'KH-2', 'KH-3', 'KH-4'])
    expect(featureCodesOf(undefined)).toEqual([])
  })
})

describe('the rows of an Add Many', () => {
  it('tidies cells and names the first problem of every row', () => {
    const rows = prepareBulkRows('phases', [
      {
        cycle_code: ' fase-1 ',
        title: 'Fase   Satu',
        status_code: 'Berjalan',
        starts_on: '1/2/2027',
      },
      { cycle_code: 'FASE-1', title: 'Kembar' },
      { cycle_code: 'FASE-2', title: '' },
      { cycle_code: 'FASE-3', title: 'Salah', status_code: 'ditunda' },
      { cycle_code: 'FASE-4', title: 'Mundur', starts_on: '10/02/2027', ends_on: '01/02/2027' },
    ])
    expect(rows[0]).toEqual({
      row: 1,
      label: 'FASE-1',
      values: {
        cycle_code: 'FASE-1',
        title: 'Fase Satu',
        status_code: 'ACTIVE',
        starts_on: '2027-02-01',
      },
      problem: undefined,
    })
    expect(rows.slice(1).map((row) => row.problem)).toEqual([
      { reason: 'DUPLICATE', field: 'cycle_code' },
      { reason: 'REQUIRED', field: 'title' },
      { reason: 'INVALID_STATUS', field: 'status_code' },
      { reason: 'END_BEFORE_START', field: 'ends_on' },
    ])
  })

  it('treats an e-mail in capitals and a UAT name in another Fase as what they are', () => {
    const members = prepareBulkRows('members', [
      { email: 'Sari@Test.Invalid' },
      { email: 'sari@test.invalid' },
    ])
    expect(members.map((row) => [row.label, row.problem?.reason])).toEqual([
      ['sari@test.invalid', undefined],
      ['sari@test.invalid', 'DUPLICATE'],
    ])
    const uats = prepareBulkRows('uats', [
      { name: 'UAT 1', cycle_code: 'FASE-1' },
      { name: 'uat 1', cycle_code: 'FASE-2' },
      { name: 'Uat 1', cycle_code: 'fase-1' },
    ])
    expect(uats.map((row) => row.problem?.reason)).toEqual([undefined, undefined, 'DUPLICATE'])
  })
})

describe('naming a refusal', () => {
  it('uses the words of each list for the same kind of refusal', () => {
    const conflict = { status: 409, code: 'CONFLICT', message: 'x' }
    expect(bulkReasonOf('files', conflict)).toBe('IN_USE')
    expect(bulkReasonOf('imports', conflict)).toBe('APPLIED')
    expect(bulkReasonOf('executions', conflict)).toBe('RUN_LOCKED')
    expect(bulkReasonOf('run_cases', { ...conflict, message: 'It already has results.' })).toBe(
      'HAS_RESULTS',
    )
    expect(bulkReasonOf('tables', { ...conflict, detail: 'HAS_ACTIVITY' })).toBe('HAS_ACTIVITY')
    expect(
      bulkReasonOf('uats', { status: 422, code: 'X', message: 'x', detail: 'Invalid transition' }),
    ).toBe('INVALID_TRANSITION')
    expect(bulkReasonOf('phases', { status: 404, code: 'NOT_FOUND', message: 'x' })).toBe(
      'NOT_FOUND',
    )
    expect(bulkReasonOf('phases', { status: 403, code: 'FORBIDDEN', message: 'x' })).toBe(
      'FORBIDDEN',
    )
  })

  it('names the account rules: the permanent Super Admin, the last one, the own account', () => {
    // The owner account is refused with 403 like a missing right, but for its own reason.
    const permanent = {
      status: 403,
      code: 'FORBIDDEN',
      message: 'The permanent Super Admin cannot be revoked or deactivated.',
      detail: 'PERMANENT_SUPER_ADMIN',
    }
    expect(bulkReasonOf('users', permanent)).toBe('PERMANENT_ACCOUNT')
    expect(
      bulkReasonOf('users', {
        status: 409,
        code: 'CONFLICT',
        message: 'At least one active Super Admin must remain.',
      }),
    ).toBe('LAST_SUPER_ADMIN')
    expect(
      bulkReasonOf('users', {
        status: 409,
        code: 'CONFLICT',
        message: 'Not on your own account.',
        detail: 'OWN_ACCOUNT',
      }),
    ).toBe('OWN_ACCOUNT')
  })

  it('names what an Add Many row ran into', () => {
    expect(bulkCreateReasonOf({ status: 409, code: 'CONFLICT', message: 'x' })).toBe('EXISTS')
    expect(bulkCreateReasonOf({ status: 422, code: 'V', message: 'x', detail: 'NO_ACCOUNT' })).toBe(
      'NO_ACCOUNT',
    )
    expect(bulkCreateReasonOf({ status: 422, code: 'V', message: 'x', detail: 'Too long' })).toBe(
      'VALIDATION_ERROR',
    )
  })

  it('accepts only the change a list takes, and never locks a Fase', () => {
    expect(bulkChangeProblem('phases', { status_code: 'COMPLETED' })).toBeNull()
    expect(bulkChangeProblem('phases', { status_code: 'LOCKED' })).toBe('NOT_FOR_THIS_LIST')
    expect(bulkChangeProblem('uats', { status_code: 'LOCKED' })).toBeNull()
    expect(bulkChangeProblem('tables', { group_id: null })).toBe('NOT_FOR_THIS_LIST')
  })
})
