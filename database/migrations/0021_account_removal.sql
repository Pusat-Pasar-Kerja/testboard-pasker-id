-- ============================================================================
-- 0021 - Akun yang dihapus (ADR 0028)
-- STATUS : Disetujui pemilik proyek (2 Des 2026: semua hal bisa ditambah, diubah, dihapus).
-- IMPACT : Hanya menambah 1 kolom users.deleted_at. Akun yang pernah bekerja (hasil uji,
--          masalah, komentar) dan dihapus Super Admin tetap menyimpan namanya pada
--          pekerjaan itu, tetapi hilang dari daftar akun dan tidak bisa masuk lagi. Tidak ada
--          data yang diubah atau dihapus oleh migrasi ini.
-- SAFE   : IF NOT EXISTS; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   ALTER TABLE users DROP COLUMN deleted_at;
-- ============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS deleted_at DATETIME(3) NULL
    COMMENT 'Dihapus dari situs; namanya tetap pada pekerjaan yang pernah dibuat' AFTER is_active;
