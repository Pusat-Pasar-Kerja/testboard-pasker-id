import type { TransferJob, TransferOutcome } from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import { ApiClientError } from './api-client'
import { waitForImport } from './data-source'

const outcome: TransferOutcome = {
  kind: 'results',
  counts: { CREATE: 90, UPDATE: 0, UNCHANGED: 0, SKIP: 0, ERROR: 0 },
  files: { linked: 0, uploaded: 125, missing: 0 },
}
const running = (done: number): TransferJob => ({ job: 'j1', state: 'RUNNING', done, total: 90 })

/** Answers in turn: a job, or an error to throw. */
function answers(...list: (TransferJob | Error)[]) {
  let asked = 0
  return {
    read: async () => {
      const next = list[Math.min(asked, list.length - 1)]!
      asked += 1
      if (next instanceof Error) throw next
      return next
    },
    asked: () => asked,
  }
}

describe('waitForImport', () => {
  it('asks until the import is done, telling how far it is', async () => {
    const seen: string[] = []
    const server = answers(running(10), running(60), { ...running(90), state: 'DONE', outcome })
    await expect(
      waitForImport(server.read, (done, total) => seen.push(`${done}/${total}`), 1),
    ).resolves.toEqual(outcome)
    expect(seen).toEqual(['10/90', '60/90', '90/90'])
  })

  it('asks again after a lost answer, since the server goes on', async () => {
    const lost = new ApiClientError(502, 'INTERNAL_ERROR', 'Bad Gateway', null)
    const offline = new ApiClientError(0, 'INTERNAL_ERROR', 'Network error', null)
    const server = answers(lost, offline, { ...running(90), state: 'DONE', outcome })
    await expect(waitForImport(server.read, undefined, 1)).resolves.toEqual(outcome)
    expect(server.asked()).toBe(3)
  })

  it('gives up after five lost answers in a row', async () => {
    const lost = new ApiClientError(504, 'INTERNAL_ERROR', 'Gateway Timeout', null)
    const server = answers(lost)
    await expect(waitForImport(server.read, undefined, 1)).rejects.toBe(lost)
    expect(server.asked()).toBe(5)
  })

  it('stops at once when the server no longer knows the import', async () => {
    const gone = new ApiClientError(404, 'NOT_FOUND', 'This import is not running anymore.', null)
    const server = answers(gone)
    await expect(waitForImport(server.read, undefined, 1)).rejects.toBe(gone)
    expect(server.asked()).toBe(1)
  })

  it('reports why an import stopped', async () => {
    const server = answers({
      ...running(40),
      state: 'FAILED',
      error: { status: 500, code: 'INTERNAL_ERROR', message: 'The import stopped.' },
    })
    await expect(waitForImport(server.read, undefined, 1)).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
    })
  })
})
