-- ============================================================================
-- 0020 - Tautan pendek untuk semua yang dibagikan (ADR 0026)
-- STATUS : Disetujui pemilik proyek (2 Des 2026).
-- IMPACT : Hanya menambah 1 tabel short_links: kode 4 karakter (mis. K7QM) untuk UAT,
--          Bug Reporting, kartu meja, dan link berkas di unduhan Excel/ZIP. Tidak ada data
--          yang diubah atau dihapus; tautan lama (/u/<kode>, /meja#<kode>) tetap berlaku.
-- SAFE   : IF NOT EXISTS; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   DROP TABLE short_links;
-- ============================================================================

CREATE TABLE IF NOT EXISTS short_links (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(8)      NOT NULL COMMENT 'K7QM: 4 karakter, selalu ada angka',
  kind        VARCHAR(16)     NOT NULL COMMENT 'UAT | BUGS | TABLE | FILE',
  project_id  BIGINT UNSIGNED NOT NULL,
  target_id   BIGINT UNSIGNED NOT NULL COMMENT 'Id UAT, proyek, kelompok, atau berkas',
  target_key  VARCHAR(32)     NOT NULL DEFAULT '' COMMENT 'Kelompok: kode kartu saat tautan dibuat',
  created_by  BIGINT UNSIGNED NULL,
  created_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_short_links_code (code),
  UNIQUE KEY uq_short_links_target (kind, target_id, target_key),
  KEY ix_short_links_project (project_id),
  CONSTRAINT fk_short_links_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_short_links_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
