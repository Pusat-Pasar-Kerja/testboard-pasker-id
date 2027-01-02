import {
  BULK_CREATE_COLUMNS,
  BULK_CREATE_MAX,
  cellText,
  type BulkCreateList,
} from '@testboard/shared'

/**
 * Reading the rows of an Add Many (ADR 0032) in the browser: cells pasted from Excel or Google
 * Sheets (tab-separated), a CSV file (comma or semicolon), or the .xlsx template. No library:
 * the workbook is unzipped with the browser's own DecompressionStream.
 */

export type SheetRows = string[][]

/** Splits delimited text into rows; quoted cells may hold the delimiter, quotes and new lines. */
export function splitDelimited(text: string, delimiter: string): SheetRows {
  const rows: SheetRows = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"' && cell === '') {
      quoted = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** Pasted cells: tabs when copied from a spreadsheet, else commas or semicolons. */
export function readPasted(text: string): SheetRows {
  const clean = text.replace(/^\uFEFF/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = firstLine.includes('\t')
    ? '\t'
    : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ','
  return splitDelimited(clean, delimiter)
}

const normal = (text: string) =>
  text.toLocaleLowerCase('id').replace(/\*/g, '').replace(/\s+/g, ' ').trim()

export interface ReadRows {
  /** One object per row, keyed by the column keys of the list. */
  rows: Record<string, string>[]
  /** The first row was a header row (so the columns may come in any order). */
  hadHeader: boolean
  /** Headers in the file that match no column (their cells are ignored). */
  unknownHeaders: string[]
  /** Rows beyond BULK_CREATE_MAX, left out. */
  leftOut: number
}

/**
 * Turns cells into rows of a list. A first row whose every filled cell names a column (in
 * Indonesian, English or the key) is a header row; otherwise the columns follow the template's
 * order. Rows with no filled cell are left out.
 */
export function rowsFor(list: BulkCreateList, cells: SheetRows): ReadRows {
  const columns = BULK_CREATE_COLUMNS[list]
  const names = new Map<string, string>()
  for (const column of columns) {
    for (const name of [column.header.id, column.header.en, column.key]) {
      names.set(normal(name), column.key)
    }
  }
  const first = (cells[0] ?? []).map((cell) => normal(cell))
  const filled = first.filter(Boolean)
  const matched = filled.filter((name) => names.has(name))
  const hadHeader = filled.length > 0 && matched.length === filled.length
  // A header row with a few unknown titles still counts when it names a required column.
  const looseHeader =
    !hadHeader &&
    matched.length > 0 &&
    columns.some(
      (column) => column.required && first.some((name) => names.get(name) === column.key),
    )
  const header = hadHeader || looseHeader
  const keys = header
    ? first.map((name) => names.get(name) ?? '')
    : columns.map((column) => column.key)
  const unknownHeaders = header
    ? (cells[0] ?? [])
        .filter((cell, index) => cell.trim() && !keys[index])
        .map((cell) => cell.trim())
    : []
  const body = (header ? cells.slice(1) : cells).filter((row) => row.some((cell) => cell.trim()))
  const rows = body.slice(0, BULK_CREATE_MAX).map((row) => {
    const record: Record<string, string> = {}
    keys.forEach((key, index) => {
      const value = row[index]?.trim() ?? ''
      if (key && value) record[key] = value
    })
    return record
  })
  return {
    rows,
    hadHeader: header,
    unknownHeaders,
    leftOut: Math.max(0, body.length - BULK_CREATE_MAX),
  }
}

// ---------------------------------------------------------------- .xlsx

interface ZipEntry {
  name: string
  method: number
  offset: number
  compressedSize: number
}

function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // The end-of-central-directory record sits in the last 64 KiB.
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) throw new Error('NOT_A_WORKBOOK')
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  for (let n = 0; n < count; n += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('NOT_A_WORKBOOK')
    const method = view.getUint16(at + 10, true)
    const compressedSize = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const offset = view.getUint32(at + 42, true)
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength))
    entries.push({ name, method, offset, compressedSize })
    at += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function entryText(bytes: Uint8Array, entry: ZipEntry): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const nameLength = view.getUint16(entry.offset + 26, true)
  const extraLength = view.getUint16(entry.offset + 28, true)
  const start = entry.offset + 30 + nameLength + extraLength
  const data = bytes.slice(start, start + entry.compressedSize)
  if (entry.method === 0) return new TextDecoder().decode(data)
  if (entry.method !== 8) throw new Error('NOT_A_WORKBOOK')
  // A plain stream over the bytes: works in every supported browser and in the test runner.
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(data)
      controller.close()
    },
  })
  return new Response(source.pipeThrough(new DecompressionStream('deflate-raw'))).text()
}

const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml')

/** Every <t> under a node, joined: shared strings and inline strings may be split in runs. */
const textOf = (node: Element) =>
  cellText([...node.getElementsByTagName('t')].map((t) => t.textContent ?? '').join(''))

/** Column letters of a cell reference ("AB12") as a 0-based index. */
function columnIndex(reference: string): number {
  let index = 0
  for (const char of reference.replace(/\d+$/, '')) index = index * 26 + char.charCodeAt(0) - 64
  return index - 1
}

/** The first worksheet of an .xlsx file, as rows of text. */
export async function readXlsx(bytes: Uint8Array): Promise<SheetRows> {
  const entries = zipEntries(bytes)
  const find = (name: string) => entries.find((entry) => entry.name === name)
  const read = async (name: string) => {
    const entry = find(name)
    return entry ? entryText(bytes, entry) : null
  }
  // The first sheet in the workbook's own order, through its relationship.
  let sheetPath = 'xl/worksheets/sheet1.xml'
  const workbook = await read('xl/workbook.xml')
  const rels = await read('xl/_rels/workbook.xml.rels')
  if (workbook && rels) {
    const sheet = xml(workbook).getElementsByTagName('sheet')[0]
    const id = sheet?.getAttribute('r:id')
    const target = [...xml(rels).getElementsByTagName('Relationship')]
      .find((rel) => rel.getAttribute('Id') === id)
      ?.getAttribute('Target')
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target}`
  }
  const sheetText = await read(sheetPath)
  if (!sheetText) throw new Error('NOT_A_WORKBOOK')
  const sharedText = await read('xl/sharedStrings.xml')
  const shared = sharedText ? [...xml(sharedText).getElementsByTagName('si')].map(textOf) : []
  const rows: SheetRows = []
  for (const row of xml(sheetText).getElementsByTagName('row')) {
    const index = Number(row.getAttribute('r') ?? rows.length + 1) - 1
    const cells: string[] = []
    let next = 0
    for (const cell of row.getElementsByTagName('c')) {
      const reference = cell.getAttribute('r')
      const column = reference ? columnIndex(reference) : next
      next = column + 1
      const type = cell.getAttribute('t')
      const value = cell.getElementsByTagName('v')[0]?.textContent ?? ''
      cells[column] =
        type === 's'
          ? (shared[Number(value)] ?? '')
          : type === 'inlineStr'
            ? textOf(cell)
            : type === 'b'
              ? value === '1'
                ? 'TRUE'
                : 'FALSE'
              : type === 'str'
                ? cellText(value)
                : value
    }
    rows[index] = Array.from(cells, (cell) => cell ?? '')
  }
  return Array.from(rows, (row) => row ?? [])
}

/** A picked file: .xlsx through the workbook reader, anything else as delimited text. */
export async function readSheetFile(file: File): Promise<SheetRows> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  if (isZip) return readXlsx(bytes)
  return readPasted(new TextDecoder().decode(bytes))
}
