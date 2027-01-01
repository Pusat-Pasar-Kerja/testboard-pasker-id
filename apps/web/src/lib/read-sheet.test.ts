import { buildXlsx, BULK_CREATE_MAX } from '@testboard/shared'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { readPasted, readSheetFile, readXlsx, rowsFor } from './read-sheet'

/**
 * Tambah Sekaligus reads what people actually have (ADR 0032): rows copied out of Excel or
 * Google Sheets, a CSV saved from either, or the filled-in template. Everything is read in the
 * browser; nothing is uploaded before the preview.
 */
const BOM = String.fromCharCode(0xfeff)

// jsdom's File has no arrayBuffer(); every browser the site supports has it.
if (!('arrayBuffer' in File.prototype)) {
  Object.defineProperty(File.prototype, 'arrayBuffer', {
    value(this: File) {
      return new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.onerror = () => reject(reader.error ?? new Error('read failed'))
        reader.readAsArrayBuffer(this)
      })
    },
  })
}

describe('pasted rows', () => {
  it('reads cells copied from Excel, with quoted cells that hold a tab or a line break', () => {
    const text = 'Kode Fase\tNama Fase\r\nFASE-1\t"Fase ""Satu""\nbaris dua"\r\nFASE-2\tDua\t\r\n'
    expect(readPasted(text)).toEqual([
      ['Kode Fase', 'Nama Fase'],
      ['FASE-1', 'Fase "Satu"\nbaris dua'],
      ['FASE-2', 'Dua', ''],
    ])
  })

  it('reads a CSV with semicolons (Excel in Indonesian) or commas, and drops the BOM', () => {
    expect(readPasted(`${BOM}Kode Fase;Nama Fase\nFASE-1;"Satu; dua"`)).toEqual([
      ['Kode Fase', 'Nama Fase'],
      ['FASE-1', 'Satu; dua'],
    ])
    expect(readPasted('cycle_code,title\nFASE-1,"One, two"')).toEqual([
      ['cycle_code', 'title'],
      ['FASE-1', 'One, two'],
    ])
  })
})

describe('rows for a list', () => {
  it('follows the header row in either language, in any order', () => {
    const read = rowsFor('phases', [
      ['Phase Name', 'Kode Fase', 'Catatan Lain'],
      ['Satu', 'FASE-1', 'abaikan'],
      ['', '', ''],
      ['Dua', 'FASE-2', ''],
    ])
    expect(read.hadHeader).toBe(true)
    expect(read.rows).toEqual([
      { title: 'Satu', cycle_code: 'FASE-1' },
      { title: 'Dua', cycle_code: 'FASE-2' },
    ])
    expect(read.unknownHeaders).toEqual(['Catatan Lain'])
    expect(read.leftOut).toBe(0)
  })

  it('uses the template order when there is no header, and keeps at most the limit', () => {
    const cells = Array.from({ length: BULK_CREATE_MAX + 5 }, (_, i) => [`M${i}`, `Fase ${i}`])
    const read = rowsFor('phases', cells)
    expect(read.hadHeader).toBe(false)
    expect(read.rows[0]).toEqual({ cycle_code: 'M0', title: 'Fase 0' })
    expect(read.rows).toHaveLength(BULK_CREATE_MAX)
    expect(read.leftOut).toBe(5)
  })
})

describe('the template as a workbook', () => {
  const sheets = [
    {
      name: 'Fase',
      header: ['Kode Fase', 'Nama Fase', 'Status'],
      rows: [
        ['FASE-1', 'Fase Satu', 'Berjalan'],
        ['FASE-2', 'Fase & <Dua>', ''],
      ],
    },
    { name: 'Petunjuk', header: ['Kolom'], rows: [['Kode Fase']] },
  ]
  // An empty cell is not written at all, so a row ends at its last filled cell.
  const expected = [
    ['Kode Fase', 'Nama Fase', 'Status'],
    ['FASE-1', 'Fase Satu', 'Berjalan'],
    ['FASE-2', 'Fase & <Dua>'],
  ]

  it('reads the first sheet of a stored workbook', async () => {
    expect(await readXlsx(buildXlsx(sheets))).toEqual(expected)
  })

  it('reads a compressed workbook, the way Excel saves it', async () => {
    const bytes = buildXlsx(sheets, { deflate: (data) => new Uint8Array(deflateRawSync(data)) })
    const file = new File([bytes], 'templat.xlsx')
    const read = await readSheetFile(file)
    expect(read).toEqual(expected)
    expect(rowsFor('phases', read).rows[1]).toEqual({ cycle_code: 'FASE-2', title: 'Fase & <Dua>' })
  })

  it('refuses a file that is not a workbook', async () => {
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0])
    await expect(readXlsx(bytes)).rejects.toThrow('NOT_A_WORKBOOK')
  })
})
