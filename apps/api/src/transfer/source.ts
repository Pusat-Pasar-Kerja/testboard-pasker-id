import {
  cellLines,
  EVIDENCE_RULES,
  evidenceTypeFor,
  extensionOf,
  fileIdFromLink,
  parseCsv,
  TRANSFER_LIMITS,
  type EvidenceRef,
  shortCodeInUrl,
} from '@testboard/shared'
import type { Pool } from 'mysql2/promise'
import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { execute, insertedId, select, type Db } from '../db/tx.js'
import type { FileService } from '../files/pipeline.js'
import { MIME_FOR_EXTENSION, sniff } from '../files/sniff.js'
import { BUCKET, STORAGE_BACKEND } from '../files/storage.js'
import { extractZipEntry, readZipEntries, type ZipEntry } from '../files/zip.js'
import { readWorkbook } from '../imports/xlsx.js'

/** Why an upload cannot be read; the web turns the code into plain words. */
export class SourceError extends Error {}

export interface ImportSource {
  filename: string
  format: 'XLSX' | 'CSV' | 'ZIP'
  sheets: { name: string; rows: string[][] }[]
  /** A file inside the uploaded ZIP by its path (case and slashes forgiven), or null. */
  file(path: string): { name: string; bytes: Buffer } | null
}

const keyOf = (path: string) =>
  path
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .trim()
    .toLowerCase()

function decodeText(bytes: Buffer): string {
  const text = bytes.toString('utf8')
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

function readTable(name: string, bytes: Buffer): ImportSource['sheets'] {
  const ext = extensionOf(name)
  if (ext === 'csv') {
    const rows = parseCsv(decodeText(bytes))
    if (rows.length === 0) throw new SourceError('EMPTY')
    return [{ name: 'CSV', rows }]
  }
  if (ext === 'xlsx') {
    try {
      return readWorkbook(bytes).sheets.map((s) => ({ name: s.name, rows: s.rows }))
    } catch {
      throw new SourceError('CORRUPT')
    }
  }
  throw new SourceError('TYPE_NOT_ALLOWED')
}

/**
 * The workbook of an import: an Excel file, a CSV file, or a ZIP from "Unduh" holding the
 * workbook and the files it lists. ZIP entries are size-checked before they are opened.
 */
export function readImportSource(bytes: Buffer, filename: string): ImportSource {
  const ext = extensionOf(filename)
  if (bytes.length === 0) throw new SourceError('EMPTY')
  if (ext !== 'zip') {
    if (bytes.length > TRANSFER_LIMITS.workbookBytes) throw new SourceError('TOO_LARGE')
    const kind = sniff(bytes.subarray(0, 4096))
    if ((ext === 'xlsx' && kind !== 'zip') || (ext === 'csv' && kind !== 'text')) {
      throw new SourceError('SIGNATURE_MISMATCH')
    }
    return {
      filename,
      format: ext === 'csv' ? 'CSV' : 'XLSX',
      sheets: readTable(filename, bytes),
      file: () => null,
    }
  }
  const entries = readZipEntries(bytes)
  if (!entries) throw new SourceError('CORRUPT')
  if (entries.length > TRANSFER_LIMITS.files + 50) throw new SourceError('TOO_MANY_FILES')
  const total = entries.reduce((sum, e) => sum + e.uncompressedSize, 0)
  if (total > TRANSFER_LIMITS.zipBytes * 2) throw new SourceError('ARCHIVE_BOMB')
  const usable = entries.filter((e) => !e.name.endsWith('/') && !/(^|\/)(__MACOSX|\.)/.test(e.name))
  const table =
    usable.find((e) => extensionOf(e.name) === 'xlsx' && !e.name.includes('/')) ??
    usable.find((e) => extensionOf(e.name) === 'xlsx') ??
    usable.find((e) => extensionOf(e.name) === 'csv')
  if (!table) throw new SourceError('NO_WORKBOOK')
  const open = (entry: ZipEntry) => {
    if (entry.uncompressedSize > TRANSFER_LIMITS.workbookBytes * 2) {
      throw new SourceError('ARCHIVE_BOMB')
    }
    try {
      return extractZipEntry(bytes, entry)
    } catch {
      throw new SourceError('CORRUPT')
    }
  }
  const byPath = new Map(usable.map((e) => [keyOf(e.name), e]))
  return {
    filename,
    format: 'ZIP',
    sheets: readTable(table.name, open(table)),
    file: (path) => {
      const entry = byPath.get(keyOf(path))
      if (!entry || entry === table) return null
      try {
        return { name: entry.name.split('/').pop() ?? entry.name, bytes: open(entry) }
      } catch {
        return null
      }
    },
  }
}

// -------------------------------------------------------------------------------- files

export interface FileCheck {
  /** Existing files of this project, from their TestBoard links. */
  linked: string[]
  /** Paths found inside the uploaded ZIP. */
  inZip: string[]
  /** Links and paths that point nowhere usable. */
  missing: string[]
  /** Files the item already has, or named twice in the row: nothing is added for them. */
  attached: string[]
}

/**
 * The files an existing item already has: their ids, and the SHA-256 of the bytes they were
 * made from. The same ZIP checked again adds no second copy of its pictures (v1.12.1).
 */
export interface AttachedFiles {
  ids: Set<string>
  sha: Set<string>
}

/**
 * Files named in an import row: TestBoard links (the same project's files are linked again,
 * nothing is uploaded) and paths inside the uploaded ZIP (stored as new files through the
 * normal checks: type, size, scan, compression). Links of other projects never resolve.
 */
export class ImportFiles {
  private readonly known = new Map<string, boolean>()
  /** Short file links (…/K7QM, ADR 0026) already looked up: code -> project and file. */
  private readonly shortCodes = new Map<string, { projectId: string; fileId: string } | null>()
  /** SHA-256 of the ZIP's files by name, worked out once. */
  private readonly hashes = new Map<string, string>()
  uploaded = 0
  linked = 0
  missing = 0

  constructor(
    private readonly pool: Pool,
    private readonly files: FileService,
    private readonly project: { id: string; code: string },
    private readonly userId: string,
    private readonly source: ImportSource,
  ) {}

  /** Which of these files of this project exist, are processed and clean. */
  private async usable(db: Db, ids: string[]): Promise<Set<string>> {
    const unknown = ids.filter((id) => !this.known.has(id))
    if (unknown.length > 0) {
      const rows = await select<{ id: string }>(
        db,
        `SELECT id FROM file_objects
          WHERE project_id = ? AND deleted_at IS NULL AND processing_status = 'READY'
            AND scan_status = 'CLEAN' AND id IN (${unknown.map(() => '?').join(', ')})`,
        [this.project.id, ...unknown],
      )
      const found = new Set(rows.map((r) => String(r.id)))
      for (const id of unknown) this.known.set(id, found.has(id))
    }
    return new Set(ids.filter((id) => this.known.get(id)))
  }

  /** The files behind short links of a downloaded sheet: this project's or another's. */
  private async lookUpShortLinks(db: Db, lines: string[]) {
    const codes = [
      ...new Set(
        lines
          .filter((text) => !fileIdFromLink(text, this.project.code) && !this.source.file(text))
          .map((text) => shortCodeInUrl(text))
          .filter((code): code is string => code !== null && !this.shortCodes.has(code)),
      ),
    ]
    if (codes.length === 0) return
    const rows = await select<{ code: string; project_id: string; target_id: string }>(
      db,
      `SELECT code, project_id, target_id FROM short_links
        WHERE kind = 'FILE' AND code IN (${codes.map(() => '?').join(', ')})`,
      codes,
    )
    for (const code of codes) this.shortCodes.set(code, null)
    for (const row of rows) {
      this.shortCodes.set(row.code, {
        projectId: String(row.project_id),
        fileId: String(row.target_id),
      })
    }
  }

  /** The file a cell line points to in this project (full or short link), or null. */
  private fileIdOf(text: string): string | null {
    const id = fileIdFromLink(text, this.project.code)
    if (id) return id
    const short = this.shortCodes.get(shortCodeInUrl(text) ?? '')
    return short && short.projectId === String(this.project.id) ? short.fileId : null
  }

  /** SHA-256 of a file inside the ZIP, worked out once per upload. */
  private shaOf(entry: { name: string; bytes: Buffer }): string {
    let sha = this.hashes.get(entry.name)
    if (!sha) {
      sha = createHash('sha256').update(entry.bytes).digest('hex')
      this.hashes.set(entry.name, sha)
    }
    return sha
  }

  /**
   * Preview: what the cells name, without storing anything. Files the item already has
   * (`attached`) and files named twice are set apart, so nothing is added twice.
   */
  async check(db: Db, cells: (string | undefined)[], attached?: AttachedFiles): Promise<FileCheck> {
    const out: FileCheck = { linked: [], inZip: [], missing: [], attached: [] }
    const ids: { id: string; text: string }[] = []
    const foreign: string[] = []
    const seenSha = new Set<string>()
    const lines = cells.flatMap((cell) => cellLines(cell))
    await this.lookUpShortLinks(db, lines)
    for (const text of lines) {
      const id = this.fileIdOf(text)
      const entry = id ? null : this.source.file(text)
      if (id) ids.push({ id, text })
      else if (entry && evidenceTypeFor(text)) {
        const sha = this.shaOf(entry)
        if (attached?.sha.has(sha) || seenSha.has(sha)) out.attached.push(text)
        else out.inZip.push(text)
        seenSha.add(sha)
      } else if (
        /\/projects\/[^/\s]+\/berkas\/\d+/.test(text) ||
        this.shortCodes.get(shortCodeInUrl(text) ?? '')
      ) {
        foreign.push(text)
      } else out.missing.push(text)
    }
    const ok = await this.usable(
      db,
      ids.map((i) => i.id),
    )
    const seenIds = new Set<string>()
    for (const { id, text } of ids) {
      if (!ok.has(id)) out.missing.push(text)
      else if (attached?.ids.has(id) || seenIds.has(id)) out.attached.push(text)
      else out.linked.push(text)
      seenIds.add(id)
    }
    // Another project's links: the files themselves come with the ZIP, else they are missing.
    if (out.inZip.length + out.attached.length === 0) out.missing.push(...foreign)
    return out
  }

  /** Apply: references to link, storing ZIP files first. Missing ones are counted. */
  async resolve(
    db: Db,
    cells: (string | undefined)[],
    attached?: AttachedFiles,
  ): Promise<EvidenceRef[]> {
    const check = await this.check(db, cells, attached)
    const refs: EvidenceRef[] = []
    for (const text of check.linked) {
      const id = this.fileIdOf(text)
      if (id) {
        refs.push({ file_id: id })
        this.linked += 1
      }
    }
    for (const path of check.inZip) {
      const id = await this.store(path)
      if (id) {
        refs.push({ file_id: id })
        this.uploaded += 1
      } else this.missing += 1
    }
    this.missing += check.missing.length
    return refs
  }

  /** One file from the ZIP through the evidence pipeline; its id once READY and CLEAN. */
  private async store(path: string): Promise<string | null> {
    const entry = this.source.file(path)
    const type = entry ? evidenceTypeFor(entry.name) : null
    if (!entry || !type || entry.bytes.length === 0) return null
    if (entry.bytes.length > EVIDENCE_RULES[type].maxBytes) return null
    const ext = extensionOf(entry.name)
    const mime = MIME_FOR_EXTENSION[ext] ?? 'application/octet-stream'
    const temp = this.files.storage.tempPath()
    await writeFile(temp, entry.bytes)
    const result = await execute(
      this.pool,
      `INSERT INTO file_objects (project_id, storage_backend, bucket_name, object_key,
                                 original_filename, original_mime, stored_mime, evidence_type,
                                 original_size_bytes, processing_status, scan_status, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PROCESSING', 'PENDING', ?)`,
      [
        this.project.id,
        STORAGE_BACKEND,
        BUCKET,
        this.files.storage.newKey(this.project.id, 'part'),
        entry.name.slice(0, 255),
        mime,
        mime,
        type,
        entry.bytes.length,
        this.userId,
      ],
    )
    const fileId = insertedId(result)
    await this.files.process({ fileId, projectId: this.project.id, tempPath: temp, ext, type })
    const done = await select<{ processing_status: string; scan_status: string }>(
      this.pool,
      'SELECT processing_status, scan_status FROM file_objects WHERE id = ?',
      [fileId],
    )
    const ready = done[0]?.processing_status === 'READY' && done[0]?.scan_status === 'CLEAN'
    if (ready) this.known.set(fileId, true)
    return ready ? fileId : null
  }
}
