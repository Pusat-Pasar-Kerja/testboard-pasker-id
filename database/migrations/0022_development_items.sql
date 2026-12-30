-- ============================================================================
-- 0022 - Pengembangan: induk Fitur dari workbook progres (ADR 0029)
-- STATUS : Disetujui pemilik proyek (30 Des 2026: setiap baris workbook "Update Progress
--          Pengembangan" memayungi satu atau beberapa Fitur di Fase mana pun; menu kiri per
--          Phase di atas Fase; Admin mengimpor workbook lalu mengubahnya di TestBoard).
-- IMPACT : Hanya menambah 2 tabel baru:
--          dev_items         satu baris workbook: ID, Phase (hanya label), Modul/Fitur,
--                            Sprint/Rilis, Product Owner, Prioritas, Tahap Saat Ini, Status,
--                            % Progress, Target Selesai, Dev %, QA %, UAT %, Tindak Lanjut,
--                            Update Terakhir.
--          dev_item_features Fitur TestBoard yang dipayungi satu baris (QA % dan UAT %
--                            dihitung dari hasil uji skenarionya).
--          Tidak ada data lama yang diubah atau dihapus. Menghapus Fitur hanya melepas
--          tautannya; menghapus baris Pengembangan tidak menyentuh Fitur dan skenarionya.
-- SAFE   : IF NOT EXISTS; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   DROP TABLE dev_item_features; DROP TABLE dev_items;
-- ============================================================================

CREATE TABLE IF NOT EXISTS dev_items (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  project_id      BIGINT UNSIGNED NOT NULL,
  item_code       VARCHAR(40) NOT NULL COMMENT 'Kolom ID workbook, mis. KH-DEV-001; kunci impor ulang',
  phase_label     VARCHAR(60) NULL COMMENT 'Kolom Phase, mis. Fase 1; hanya label, tidak mengikat Fase',
  title           VARCHAR(255) NOT NULL COMMENT 'Kolom Modul/Fitur',
  release_label   VARCHAR(100) NULL COMMENT 'Kolom Sprint/Rilis',
  product_owner   VARCHAR(150) NULL,
  priority_code   VARCHAR(16) NULL COMMENT 'CRITICAL|HIGH|MEDIUM|LOW',
  stage_code      VARCHAR(16) NOT NULL DEFAULT 'BACKLOG' COMMENT 'BACKLOG|DEVELOPMENT|PRODUCTION',
  status_code     VARCHAR(24) NOT NULL DEFAULT 'TODO'
                  COMMENT 'TODO|ON_PROGRESS|DONE_DEV|QA|UAT|WAITING_RELEASE|ON_HOLD|BUG_FIXING|PRODUCTION',
  progress_pct    DECIMAL(5,2) NULL COMMENT 'Kolom % Progress (0-100), diisi tim',
  dev_pct         DECIMAL(5,2) NULL COMMENT 'Kolom Dev % (0-100), diisi tim',
  qa_pct          DECIMAL(5,2) NULL COMMENT 'Dipakai selama Fitur terkait belum punya skenario',
  uat_pct         DECIMAL(5,2) NULL COMMENT 'Dipakai selama Fitur terkait belum punya skenario',
  target_text     VARCHAR(100) NULL COMMENT 'Kolom Target Selesai, ditulis apa adanya',
  follow_up       VARCHAR(500) NULL COMMENT 'Kolom Tindak Lanjut',
  last_update_on  DATE NULL COMMENT 'Kolom Update Terakhir',
  created_by      BIGINT UNSIGNED NULL,
  updated_by      BIGINT UNSIGNED NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_dev_item_code (project_id, item_code),
  KEY ix_dev_items_phase (project_id, phase_label),
  CONSTRAINT fk_dev_items_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_dev_items_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_dev_items_updater FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS dev_item_features (
  dev_item_id     BIGINT UNSIGNED NOT NULL,
  module_id       BIGINT UNSIGNED NOT NULL,
  added_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (dev_item_id, module_id),
  KEY ix_dev_item_features_module (module_id),
  CONSTRAINT fk_dev_item_features_item FOREIGN KEY (dev_item_id) REFERENCES dev_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_dev_item_features_module FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
