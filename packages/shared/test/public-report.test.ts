import { describe, expect, it } from 'vitest'
import { publicReportPage, publicReportText } from '../src/index.js'

describe('the page of a public report', () => {
  it('is kept above the text and read back for the review card', () => {
    const text = publicReportText('halaman daftar akun', 'Tombol Daftar tidak bisa ditekan.')
    expect(text).toBe('Halaman: halaman daftar akun\n\nTombol Daftar tidak bisa ditekan.')
    expect(publicReportPage(text)).toBe('halaman daftar akun')
  })

  it('is left out when the reporter did not write one', () => {
    expect(publicReportText(undefined, 'Huruf terlalu kecil.')).toBe('Huruf terlalu kecil.')
    expect(publicReportPage('Huruf terlalu kecil.')).toBeNull()
    expect(publicReportPage(null)).toBeNull()
  })

  it('still reads the line of reports sent before v1.14.0', () => {
    expect(publicReportPage('Halaman/fitur: Beranda\n\nGambar tidak muncul.')).toBe('Beranda')
  })
})
