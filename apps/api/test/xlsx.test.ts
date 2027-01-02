import { buildXlsx as buildExport } from '@testboard/shared'
import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../src/imports/xlsx.js'
import { buildXlsx } from './support/xlsx-fixture.js'

describe('the text of a workbook', () => {
  const rows = [
    ['Judul', 'Langkah'],
    ['Klik “Lapor” pada 30–31 Juli', 'Buka menu\nKlik tombol ✓ 😀'],
    ['R&D <uji>', 'Ditulis apa adanya: &#8220; dan &amp;'],
  ]

  it('is the same whether a program wrote a character itself or its number', () => {
    const plain = readWorkbook(buildXlsx([{ name: 'Fase 1–2', rows }])).sheets[0]!
    const numbered = readWorkbook(buildXlsx([{ name: 'Fase 1–2', rows }], { numbered: true }))
      .sheets[0]!
    expect(plain.rows).toEqual(rows)
    expect(numbered.rows).toEqual(rows)
    expect([plain.name, numbered.name]).toEqual(['Fase 1–2', 'Fase 1–2'])
  })

  it('reads the line ends Excel writes as "_x000D_"', () => {
    const sheet = readWorkbook(buildXlsx([{ name: 'A', rows: [['satu_x000D_\ndua']] }])).sheets[0]!
    expect(sheet.rows).toEqual([['satu\ndua']])
  })

  it('comes back unchanged from a downloaded file', () => {
    const typed = ['Klik “Lapor” 😀', 'kode _x000D_ dan &#8220;', 'baris satu\nbaris dua']
    const bytes = buildExport([{ name: 'Data', header: ['A', 'B', 'C'], rows: [typed] }])
    expect(readWorkbook(Buffer.from(bytes)).sheets[0]!.rows[1]).toEqual(typed)
  })
})
