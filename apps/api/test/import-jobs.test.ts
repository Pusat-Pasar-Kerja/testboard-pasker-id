import type { TransferOutcome } from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import { AppError } from '../src/lib/errors.js'
import { ImportJobs, type ImportProgress } from '../src/transfer/jobs.js'

const outcome: TransferOutcome = {
  kind: 'bugs',
  counts: { CREATE: 2, UPDATE: 0, UNCHANGED: 0, SKIP: 0, ERROR: 0 },
  files: { linked: 0, uploaded: 0, missing: 0 },
}
const rina = { projectId: '1', userId: '10' }

/** Work that ends only when the test says so, reporting its progress on the way. */
function heldWork() {
  let finish!: () => void
  let fail!: (error: unknown) => void
  let progress!: ImportProgress
  const work = (p: ImportProgress) =>
    new Promise<TransferOutcome>((resolve, reject) => {
      progress = p
      p.total = 2
      finish = () => resolve(outcome)
      fail = reject
    })
  return { work, finish: () => finish(), fail: (e: unknown) => fail(e), step: () => progress }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('ImportJobs', () => {
  it('answers with the outcome when the import ends within the wait', async () => {
    const jobs = new ImportJobs(1000)
    await expect(jobs.run(rina, 't1', async () => outcome)).resolves.toEqual({ outcome })
  })

  it('answers with the error when the import fails within the wait', async () => {
    const jobs = new ImportJobs(1000)
    const refused = new AppError(409, 'CONFLICT', 'Upload the file again.')
    await expect(
      jobs.run(rina, 't1', async () => {
        throw refused
      }),
    ).rejects.toBe(refused)
  })

  it('goes on in the background after the wait and tells how far it is', async () => {
    const jobs = new ImportJobs(0)
    const held = heldWork()
    const answer = await jobs.run(rina, 't1', held.work)
    if (!('job' in answer)) throw new Error('expected a job')
    expect(answer.job).toMatchObject({ state: 'RUNNING', done: 0, total: 2 })

    held.step().done = 1
    expect(jobs.get(answer.job.job, rina)).toMatchObject({ state: 'RUNNING', done: 1 })
    // Only the person who started it, in its own project, can follow it.
    expect(jobs.get(answer.job.job, { projectId: '1', userId: '11' })).toBeNull()
    expect(jobs.get(answer.job.job, { projectId: '2', userId: '10' })).toBeNull()

    held.step().done = 2
    held.finish()
    await settle()
    expect(jobs.get(answer.job.job, rina)).toMatchObject({ state: 'DONE', done: 2, outcome })
  })

  it('follows the same job when the same upload is applied again', async () => {
    const jobs = new ImportJobs(0)
    const held = heldWork()
    const first = await jobs.run(rina, 't1', held.work)
    const again = await jobs.run(rina, 't1', async () => {
      throw new Error('must not run twice')
    })
    if (!('job' in first) || !('job' in again)) throw new Error('expected jobs')
    expect(again.job.job).toBe(first.job.job)
    expect(jobs.running(rina, 't1')?.job).toBe(first.job.job)
    held.finish()
    await settle()
    expect(jobs.running(rina, 't1')).toBeNull()
  })

  it('refuses a second import in the same project while one runs', async () => {
    const jobs = new ImportJobs(0)
    const held = heldWork()
    await jobs.run(rina, 't1', held.work)
    const busy = jobs.run({ projectId: '1', userId: '11' }, 't2', async () => outcome)
    await expect(busy).rejects.toMatchObject({
      status: 409,
      details: [{ field: 'token', message: 'BUSY' }],
    })
    // Another project is not held up.
    await expect(
      jobs.run({ projectId: '2', userId: '11' }, 't3', async () => outcome),
    ).resolves.toMatchObject({ job: { state: 'RUNNING' } })
    held.fail(new Error('database gone'))
    await settle()
    // A failed import frees the project, and the reason is kept for the web.
    expect(jobs.running(rina, 't4')).toBeNull()
  })

  it('keeps the reason a background import stopped', async () => {
    const jobs = new ImportJobs(0)
    const held = heldWork()
    const answer = await jobs.run(rina, 't1', held.work)
    if (!('job' in answer)) throw new Error('expected a job')
    held.fail(new Error('database gone'))
    await settle()
    expect(jobs.get(answer.job.job, rina)).toMatchObject({
      state: 'FAILED',
      error: { status: 500, code: 'INTERNAL_ERROR' },
    })
  })
})
