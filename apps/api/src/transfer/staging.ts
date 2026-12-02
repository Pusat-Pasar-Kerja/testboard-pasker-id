import type { TransferImportKind } from '@testboard/shared'
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'

/** How long a checked upload waits for "Terapkan". */
const KEEP_MS = 60 * 60 * 1000

export interface StagedUpload {
  kind: TransferImportKind
  /** null for the website's accounts. */
  projectId: string | null
  userId: string
  filename: string
  /** ZIP or workbook. */
  format: 'XLSX' | 'CSV' | 'ZIP'
  stagedAt: number
}

/**
 * Uploads between the preview and "Terapkan" (ADR 0022): kept for an hour in a private
 * folder, handed back only to the same person for the same project and kind.
 */
export class ImportStaging {
  private readonly dir: string

  constructor(storageRoot: string) {
    this.dir = resolve(storageRoot, 'transfer')
  }

  private pathOf(token: string, ext: 'bin' | 'json') {
    if (!/^[0-9a-f-]{36}$/.test(token)) throw new Error('Invalid token')
    const path = resolve(this.dir, `${token}.${ext}`)
    if (!path.startsWith(this.dir + sep)) throw new Error('Invalid token')
    return path
  }

  /** Moves the received temp file in and returns its token. */
  async put(meta: Omit<StagedUpload, 'stagedAt'>, tempPath: string): Promise<string> {
    await mkdir(this.dir, { recursive: true })
    await this.sweep()
    const token = randomUUID()
    const target = this.pathOf(token, 'bin')
    try {
      await rename(tempPath, target)
    } catch {
      await copyFile(tempPath, target)
      await rm(tempPath, { force: true })
    }
    const full: StagedUpload = { ...meta, stagedAt: Date.now() }
    await writeFile(this.pathOf(token, 'json'), JSON.stringify(full))
    return token
  }

  /** The staged bytes, only for the same person, project and kind, within the hour. */
  async take(
    token: string,
    expect: Pick<StagedUpload, 'kind' | 'projectId' | 'userId'>,
  ): Promise<{ meta: StagedUpload; bytes: Buffer } | null> {
    let meta: StagedUpload
    try {
      meta = JSON.parse(await readFile(this.pathOf(token, 'json'), 'utf8')) as StagedUpload
    } catch {
      return null
    }
    const fresh = Date.now() - meta.stagedAt < KEEP_MS
    const same =
      meta.kind === expect.kind &&
      meta.projectId === expect.projectId &&
      meta.userId === expect.userId
    if (!fresh || !same) return null
    try {
      return { meta, bytes: await readFile(this.pathOf(token, 'bin')) }
    } catch {
      return null
    }
  }

  async remove(token: string): Promise<void> {
    await rm(this.pathOf(token, 'bin'), { force: true })
    await rm(this.pathOf(token, 'json'), { force: true })
  }

  /** Forget uploads older than an hour. */
  async sweep(): Promise<void> {
    let names: string[]
    try {
      names = await readdir(this.dir)
    } catch {
      return
    }
    const now = Date.now()
    for (const name of names) {
      const path = join(this.dir, name)
      try {
        if (now - (await stat(path)).mtimeMs > KEEP_MS) await rm(path, { force: true })
      } catch {
        // Already gone.
      }
    }
  }
}
