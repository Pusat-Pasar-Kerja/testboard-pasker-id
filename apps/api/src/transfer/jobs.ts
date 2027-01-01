import { randomUUID } from 'node:crypto'
import type { TransferJob, TransferOutcome } from '@testboard/shared'
import { AppError } from '../lib/errors.js'

/** Rows handled so far, updated by the import while it runs. */
export interface ImportProgress {
  done: number
  total: number
}

interface Owner {
  projectId: string
  userId: string
}

interface Job extends Owner {
  id: string
  /** The checked upload it applies: pressing "Terapkan" again follows the same job. */
  token: string
  state: TransferJob['state']
  progress: ImportProgress
  outcome?: TransferOutcome
  error?: TransferJob['error']
  endedAt?: number
}

/** Finished jobs are kept this long for the web to read them. */
const KEEP_MS = 60 * 60 * 1000
/** How long "Terapkan" waits before it answers with a job instead (the proxy waits ~60 s). */
export const IMPORT_WAIT_MS = 20_000

function errorOf(error: unknown): NonNullable<TransferJob['error']> {
  if (error instanceof AppError) {
    return { status: error.status, code: error.code, message: error.message }
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'The import stopped.' }
}

/**
 * "Terapkan" of a big file (a ZIP with many pictures, each one optimised and checked) can take
 * minutes, and the proxy in front of the server gives up after about a minute. The route waits a
 * little: a quick import answers as before, a slow one answers 202 with a job and goes on here,
 * in the same process, while the web asks for it (v1.12.1).
 *
 * One import runs per project at a time, since two at once could write the same rows twice. A
 * job lives in memory only; after a restart the rows already written stay written, and checking
 * the same file again shows what is still missing.
 */
export class ImportJobs {
  private readonly jobs = new Map<string, Job>()

  constructor(private readonly waitMs = IMPORT_WAIT_MS) {}

  /**
   * The job still applying this upload, to follow again; null when no import of the project
   * runs. Another import still running in the project is refused.
   */
  running(owner: Owner, token: string): TransferJob | null {
    this.prune()
    for (const job of this.jobs.values()) {
      if (job.state !== 'RUNNING' || job.projectId !== owner.projectId) continue
      if (job.token === token && job.userId === owner.userId) return this.view(job)
      throw new AppError(409, 'CONFLICT', 'Another import of this project is still running.', [
        { field: 'token', message: 'BUSY' },
      ])
    }
    return null
  }

  /** The outcome when the work ends within the wait (its error is thrown then), else the job. */
  async run(
    owner: Owner,
    token: string,
    work: (progress: ImportProgress) => Promise<TransferOutcome>,
  ): Promise<{ outcome: TransferOutcome } | { job: TransferJob }> {
    const same = this.running(owner, token)
    if (same) return { job: same }
    const job: Job = {
      id: randomUUID(),
      ...owner,
      token,
      state: 'RUNNING',
      progress: { done: 0, total: 0 },
    }
    this.jobs.set(job.id, job)
    const running = work(job.progress).then(
      (outcome) => {
        job.state = 'DONE'
        job.outcome = outcome
        job.endedAt = Date.now()
        return { outcome }
      },
      (error: unknown) => {
        job.state = 'FAILED'
        job.error = errorOf(error)
        job.endedAt = Date.now()
        throw error
      },
    )
    // A failure after the answer is only reported through the job.
    running.catch(() => undefined)
    if (this.waitMs > 0) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const waited = new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), this.waitMs)
      })
      try {
        // A failure within the wait is answered as an error, exactly as before.
        const first = await Promise.race([running, waited])
        if (first) return first
      } finally {
        clearTimeout(timer)
      }
    }
    return { job: this.view(job) }
  }

  /** A job of this project, started by this person; null when unknown or expired. */
  get(id: string, owner: Owner): TransferJob | null {
    this.prune()
    const job = this.jobs.get(id)
    if (!job || job.projectId !== owner.projectId || job.userId !== owner.userId) return null
    return this.view(job)
  }

  private view(job: Job): TransferJob {
    return {
      job: job.id,
      state: job.state,
      done: job.progress.done,
      total: job.progress.total,
      ...(job.outcome ? { outcome: job.outcome } : {}),
      ...(job.error ? { error: job.error } : {}),
    }
  }

  private prune() {
    const now = Date.now()
    for (const [id, job] of this.jobs) {
      if (job.endedAt !== undefined && now - job.endedAt > KEEP_MS) this.jobs.delete(id)
    }
  }
}
