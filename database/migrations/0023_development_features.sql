-- ============================================================================
-- 0023 - Pengembangan memakai Fitur yang sama dengan Fase (ADR 0030)
-- STATUS : Disetujui pemilik proyek (30 Des 2026): setiap baris workbook adalah progres milik
--          satu Fitur, yaitu Fitur yang sama dengan yang ada di Fase; semua Fitur tercatat di
--          Pengembangan; tiap Fitur punya saklar Tampilkan di Publik; data v1.10.0 dipindahkan
--          otomatis dengan aturan yang sama seperti impor.
-- IMPACT : Tidak ada tabel baru. Dua kolom baru:
--          dev_items.module_id  Fitur pemilik baris progres ini.
--          modules.dev_public   Fitur tampil di bagian Progres Pengembangan di Beranda publik
--                               (0 = tersembunyi, bawaan untuk semua Fitur).
--          Setiap baris dev_items yang sudah ada mendapat Fitur, berurutan:
--            1. Fitur satu-satunya yang dulu dihubungkan lewat Atur Fitur;
--            2. Fitur proyek dengan nama yang sama (huruf besar-kecil dan spasi tidak
--               dibedakan; bila ada beberapa, yang paling lama);
--            3. Fitur baru bernama sama, kodenya ID baris pertama (mis. KH-DEV-015). Fitur baru
--               tanpa skenario tampil di Belum Masuk Fase. Baris yang namanya sama memakai
--               satu Fitur yang sama.
--          Tidak ada data yang diubah selain itu dan tidak ada yang dihapus. Tabel
--          dev_item_features tetap ada sebagai catatan v1.10.0 dan tidak dipakai lagi.
-- SAFE   : IF (NOT) EXISTS, WHERE module_id IS NULL, INSERT IGNORE; aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   ALTER TABLE dev_items DROP FOREIGN KEY fk_dev_items_module, DROP INDEX ix_dev_items_module,
--     DROP COLUMN module_id;
--   ALTER TABLE modules DROP COLUMN dev_public;
-- ============================================================================

ALTER TABLE dev_items
  ADD COLUMN IF NOT EXISTS module_id BIGINT UNSIGNED NULL
    COMMENT 'Fitur pemilik baris ini; Pengembangan memakai Fitur yang sama dengan Fase' AFTER project_id,
  ADD INDEX IF NOT EXISTS ix_dev_items_module (module_id);
ALTER TABLE dev_items
  ADD CONSTRAINT fk_dev_items_module FOREIGN KEY IF NOT EXISTS (module_id)
    REFERENCES modules(id) ON DELETE CASCADE;

ALTER TABLE modules
  ADD COLUMN IF NOT EXISTS dev_public TINYINT(1) NOT NULL DEFAULT 0
    COMMENT 'Tampil di Progres Pengembangan, Beranda publik; 0 = tersembunyi';

-- 1. Fitur yang dulu dihubungkan lewat "Atur Fitur", bila tepat satu.
UPDATE dev_items d
  JOIN (SELECT dev_item_id, MIN(module_id) AS module_id
          FROM dev_item_features
         GROUP BY dev_item_id
        HAVING COUNT(*) = 1) one ON one.dev_item_id = d.id
   SET d.module_id = one.module_id
 WHERE d.module_id IS NULL;

-- 2. Fitur proyek dengan nama yang sama; bila ada beberapa, yang paling lama.
UPDATE dev_items d
  JOIN (SELECT project_id, LOWER(TRIM(REGEXP_REPLACE(name, '[[:space:]]+', ' '))) AS name_key,
               MIN(id) AS module_id
          FROM modules
         GROUP BY project_id, name_key) m
    ON m.project_id = d.project_id
   AND m.name_key = LOWER(TRIM(REGEXP_REPLACE(d.title, '[[:space:]]+', ' ')))
   SET d.module_id = m.module_id
 WHERE d.module_id IS NULL;

-- 3. Fitur baru untuk nama yang belum ada: satu Fitur per nama, dengan kode dan tulisan nama
--    dari baris pertamanya (ID terkecil); spasi ganda dirapikan.
INSERT IGNORE INTO modules (project_id, module_code, name)
SELECT d.project_id, d.item_code, LEFT(TRIM(REGEXP_REPLACE(d.title, '[[:space:]]+', ' ')), 200)
  FROM dev_items d
 WHERE d.module_id IS NULL
   AND d.item_code = (
         SELECT MIN(f.item_code)
           FROM dev_items f
          WHERE f.project_id = d.project_id
            AND f.module_id IS NULL
            AND LOWER(TRIM(REGEXP_REPLACE(f.title, '[[:space:]]+', ' ')))
              = LOWER(TRIM(REGEXP_REPLACE(d.title, '[[:space:]]+', ' '))));

-- 4. Baris tadi dipasangkan dengan Fitur barunya (aturan langkah 2 diulang).
UPDATE dev_items d
  JOIN (SELECT project_id, LOWER(TRIM(REGEXP_REPLACE(name, '[[:space:]]+', ' '))) AS name_key,
               MIN(id) AS module_id
          FROM modules
         GROUP BY project_id, name_key) m
    ON m.project_id = d.project_id
   AND m.name_key = LOWER(TRIM(REGEXP_REPLACE(d.title, '[[:space:]]+', ' ')))
   SET d.module_id = m.module_id
 WHERE d.module_id IS NULL;

-- 5. Nama yang terlalu panjang untuk Fitur (lebih dari 200 huruf): lewat kodenya.
UPDATE dev_items d
  JOIN modules m ON m.project_id = d.project_id AND m.module_code = d.item_code
   SET d.module_id = m.id
 WHERE d.module_id IS NULL;
