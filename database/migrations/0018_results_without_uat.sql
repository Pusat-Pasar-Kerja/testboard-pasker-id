-- ============================================================================
-- 0018 - Hasil tanpa UAT dan "Dilaporkan oleh" (ADR 0021)
-- STATUS : Disetujui pemilik proyek (2 Des 2026).
-- IMPACT : Hanya menambah kolom dan satu indeks:
--          test_runs.run_kind ('UAT' atau 'ROUTINE'; bawaan 'UAT', jadi semua UAT lama tetap
--          UAT); test_executions.reporter_name dan reporter_email (nama dan email pengisi
--          hasil); workshop_table_members.contact_email (email yang diketik peserta di meja,
--          sebagai kontak, bukan akun). Tidak ada data yang diubah atau dihapus.
-- SAFE   : IF NOT EXISTS; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   ALTER TABLE test_runs DROP INDEX ix_runs_kind, DROP COLUMN run_kind;
--   ALTER TABLE test_executions DROP COLUMN reporter_name, DROP COLUMN reporter_email;
--   ALTER TABLE workshop_table_members DROP COLUMN contact_email;
-- ============================================================================

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS run_kind VARCHAR(16) NOT NULL DEFAULT 'UAT'
    COMMENT 'UAT = acara uji; ROUTINE = hasil tanpa UAT, satu per Fase' AFTER cycle_id,
  ADD INDEX IF NOT EXISTS ix_runs_kind (project_id, run_kind, cycle_id);

ALTER TABLE test_executions
  ADD COLUMN IF NOT EXISTS reporter_name VARCHAR(200) NULL
    COMMENT 'Dilaporkan oleh: nama saat hasil disimpan' AFTER legacy_tester_name,
  ADD COLUMN IF NOT EXISTS reporter_email VARCHAR(254) NULL
    COMMENT 'Dilaporkan oleh: email saat hasil disimpan' AFTER reporter_name;

ALTER TABLE workshop_table_members
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(254) NULL
    COMMENT 'Email yang diketik anggota di meja (kontak, bukan akun)' AFTER user_id;
