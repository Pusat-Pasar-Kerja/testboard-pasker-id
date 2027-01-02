import { describe, expect, it } from 'vitest'
import { buildXlsx, cellText } from '../src/index.js'

describe('the text of a cell', () => {
  it('turns Excel codes back into what was typed', () => {
    expect(cellText('satu_x000D_\ndua')).toBe('satu\ndua')
    expect(cellText('satu\r\ndua\rtiga')).toBe('satu\ndua\ntiga')
    expect(cellText('ditulis _x005F_x000D_')).toBe('ditulis _x000D_')
    expect(cellText('_x0000_kosong_x000B_')).toBe('kosong')
    expect(cellText('REGION_MISMATCH _x12_ 😀 “kutip”')).toBe('REGION_MISMATCH _x12_ 😀 “kutip”')
  })

  it('is written so that it reads back the same, without characters XML cannot carry', () => {
    const lone = String.fromCharCode(0xd83d)
    const xml = new TextDecoder().decode(
      buildXlsx([
        { name: 'A', header: ['x'], rows: [[`a_x0041_b${lone}c${String.fromCharCode(7)} 😀`]] },
      ]),
    )
    expect(xml).toContain('a_x005F_x0041_bc 😀')
  })
})
