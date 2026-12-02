# ADR 0027: Evidence Required for Problems and "Tidak Sesuai" Results

- Status: Diterima / Accepted (v1.8.0, 2026-12-02)

## Konteks / Context

Pemilik bertanya kenapa formulir publik "Laporkan Masalah" tidak bisa menambah file media, dan
menegaskan: "semua fitur ... memerlukan File Media, dan ini part of evidence juga. Wajib dong."
Sebelumnya bukti hanya disarankan untuk hasil Tidak Sesuai, opsional untuk masalah, dan formulir
publik tidak punya unggahan sama sekali.
_The owner noticed the public report form took no files and asked for evidence to be required.
Before, evidence was suggested for failed results, optional for problems, and absent from the
public form._

## Keputusan / Decision

1. **Di mana wajib** (pilihan Pemilik): setiap laporan masalah baru (formulir tim, Mode Mudah,
   formulir publik) dan setiap hasil **Tidak Sesuai** (formulir tim dan Mode Mudah) membawa
   minimal satu foto atau berkas. Hasil lain (Sesuai, Terhambat, Dilewati) dan "Saya Juga
   Mengalami" tetap tanpa kewajiban. Aturannya ada di skema bersama (`EVIDENCE_REQUIRED`), jadi
   server, data demo, dan formulir menolak dengan pesan yang sama.
2. **Jenis berkas untuk publik dan peserta meja** (pilihan Pemilik): foto (JPG/PNG/WebP) dan
   dokumen (PDF/Word/Excel), tanpa video dan tanpa log. Tim tetap bisa melampirkan log.
3. **Unggahan formulir publik** (`POST /public/projects/:kode/report-files`) hanya terbuka saat
   Bug Reporting publik menerima laporan. Setiap berkas melewati pemeriksaan yang sama dengan
   berkas tim, dan jawabannya membawa bukti (HMAC proyek dan nomor berkas). Laporan hanya boleh
   melampirkan berkas yang buktinya cocok, sehingga orang tidak bisa menempelkan berkas orang lain
   dengan menebak nomornya. Satu perangkat paling banyak 30 berkas per jam; satu laporan paling
   banyak 5 berkas.
4. **Data lama dan impor dikecualikan**: hasil dan masalah yang sudah tersimpan tidak diubah, dan
   impor dari Excel lama tetap diterima tanpa bukti (`executionRecordSchema`,
   `defectRecordSchema`).

## Akibat / Consequences

- Kunci bukti hanya hidup di proses API. Bila server dimulai ulang di antara unggah dan kirim,
  formulir meminta berkasnya diunggah ulang dengan pesan yang jelas.
- Di Mode Mudah, jawaban Tidak Sesuai butuh internet untuk mengunggah fotonya; jawaban lain tetap
  bisa disimpan di perangkat saat koneksi putus.
- Berkas publik yang tidak jadi dikirim dibersihkan oleh pembersihan berkas tak terpakai yang
  sudah ada.
