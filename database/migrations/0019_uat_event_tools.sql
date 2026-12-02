-- ============================================================================
-- 0019 - Alat acara UAT: tautan pendek, gambar pratinjau, Berita Acara (ADR 0024)
-- STATUS : Disetujui pemilik proyek (2 Des 2026).
-- IMPACT : Hanya menambah kolom dan satu indeks unik di test_runs:
--          share_code (kode tautan pendek /u/<kode>), share_image_file_id (gambar
--          pratinjau JPEG 1200x630), minutes_json (isian Berita Acara: nomor, tempat,
--          tanggal, kesimpulan, catatan, kop, penanda tangan). Tidak ada data yang diubah
--          atau dihapus.
-- SAFE   : IF NOT EXISTS; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   ALTER TABLE test_runs DROP INDEX uq_runs_share_code, DROP COLUMN share_code,
--     DROP COLUMN share_image_file_id, DROP COLUMN minutes_json;
-- ============================================================================

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS share_code VARCHAR(16) NULL
    COMMENT 'Kode tautan pendek /u/<kode> (ADR 0024)' AFTER public_intro,
  ADD COLUMN IF NOT EXISTS share_image_file_id BIGINT UNSIGNED NULL
    COMMENT 'Gambar pratinjau tautan UAT (JPEG 1200x630)' AFTER share_code,
  ADD COLUMN IF NOT EXISTS minutes_json LONGTEXT NULL
    COMMENT 'Berita Acara UAT: isian Admin (JSON)' AFTER share_image_file_id,
  ADD UNIQUE INDEX IF NOT EXISTS uq_runs_share_code (share_code);
