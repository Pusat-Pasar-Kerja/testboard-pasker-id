import { describe, expect, it } from 'vitest'
import { titleCase } from './title-case.js'

describe('titleCase', () => {
  it('follows the PUEBI rule for Indonesian titles', () => {
    expect(titleCase('Simpan gambar pratinjau', 'id')).toBe('Simpan Gambar Pratinjau')
    // Function words stay small unless they come first.
    expect(titleCase('Hasil yang diharapkan', 'id')).toBe('Hasil yang Diharapkan')
    expect(titleCase('Tambah skenario uji ke UAT', 'id')).toBe('Tambah Skenario Uji ke UAT')
    expect(titleCase('Masuk sebagai pengguna demo', 'id')).toBe('Masuk sebagai Pengguna Demo')
    expect(titleCase('dari impor', 'id')).toBe('Dari Impor')
    expect(titleCase('Tanpa UAT: catatan biasa di skenario', 'id')).toBe(
      'Tanpa UAT: Catatan Biasa di Skenario',
    )
    // Both parts of a reduplicated word take a capital.
    expect(titleCase('Masing-masing meja', 'id')).toBe('Masing-Masing Meja')
    expect(titleCase('Catatan masuk (untuk keamanan)', 'id')).toBe('Catatan Masuk (untuk Keamanan)')
    // Both sides of a slash are words.
    expect(titleCase('Build/versi dan/atau fitur (K/L)', 'id')).toBe(
      'Build/Versi dan/atau Fitur (K/L)',
    )
  })

  it('writes English Title Case', () => {
    expect(titleCase('Make a short link', 'en')).toBe('Make a Short Link')
    expect(titleCase('Download the QR (PNG)', 'en')).toBe('Download the QR (PNG)')
    // The last word takes a capital, unless the label ends with a name.
    expect(titleCase('Assigned to', 'en')).toBe('Assigned To')
    expect(titleCase('Features in {{name}}', 'en')).toBe('Features in {{name}}')
    // Small words of a phrasal verb belong to the verb.
    expect(titleCase('You are signed in as {{role}}', 'en')).toBe('You Are Signed In as {{role}}')
    expect(titleCase('Signed-in devices', 'en')).toBe('Signed-In Devices')
    expect(titleCase('Easy-to-read letters', 'en')).toBe('Easy-to-Read Letters')
    expect(titleCase('Forgot e-mail', 'en')).toBe('Forgot E-mail')
    expect(titleCase('Not mapped yet (becomes Open)', 'en')).toBe('Not Mapped Yet (Becomes Open)')
  })

  it('keeps names, codes, addresses and placeholders exactly as written', () => {
    expect(titleCase('Buka TestBoard di iOS', 'id')).toBe('Buka TestBoard di iOS')
    expect(titleCase('Kartu meja A4 untuk {{name}}', 'id')).toBe('Kartu Meja A4 untuk {{name}}')
    expect(titleCase('Excel (.xlsx)', 'id')).toBe('Excel (.xlsx)')
    expect(titleCase('Kirim ke nama@contoh.go.id', 'id')).toBe('Kirim ke nama@contoh.go.id')
    expect(titleCase('Unduh / impor', 'id')).toBe('Unduh / Impor')
    expect(titleCase('Fase › fitur', 'id')).toBe('Fase › Fitur')
    expect(titleCase('1 s.d. 3 Desember', 'id')).toBe('1 s.d. 3 Desember')
    // Already in title case: nothing changes.
    expect(titleCase('Hasil yang Diharapkan', 'id')).toBe('Hasil yang Diharapkan')
  })
})
