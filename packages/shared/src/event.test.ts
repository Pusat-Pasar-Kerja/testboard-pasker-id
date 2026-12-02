import { describe, expect, it } from 'vitest'
import { formalDateId, longDateId, terbilang, uatMinutesSchema } from './event.js'

describe('terbilang', () => {
  it('writes numbers the way formal Indonesian documents do', () => {
    expect(terbilang(0)).toBe('nol')
    expect(terbilang(2)).toBe('dua')
    expect(terbilang(11)).toBe('sebelas')
    expect(terbilang(12)).toBe('dua belas')
    expect(terbilang(21)).toBe('dua puluh satu')
    expect(terbilang(100)).toBe('seratus')
    expect(terbilang(115)).toBe('seratus lima belas')
    expect(terbilang(1000)).toBe('seribu')
    expect(terbilang(1985)).toBe('seribu sembilan ratus delapan puluh lima')
    expect(terbilang(2026)).toBe('dua ribu dua puluh enam')
  })
})

describe('Berita Acara dates', () => {
  it('names the day and spells the date out', () => {
    expect(formalDateId('2026-12-02')).toBe(
      'Rabu, tanggal dua bulan Desember tahun dua ribu dua puluh enam (02-12-2026)',
    )
    expect(longDateId('2026-12-02')).toBe('2 Desember 2026')
  })

  it('fills the empty fields of the minutes', () => {
    expect(uatMinutesSchema.parse({})).toEqual({
      number: '',
      place: '',
      date: null,
      conclusion: '',
      notes: '',
      letterhead: true,
      signers: [],
    })
  })
})
