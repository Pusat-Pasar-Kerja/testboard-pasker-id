-- ============================================================================
-- 0024 - Kode huruf di teks hasil impor menjadi tanda aslinya
-- STATUS : Disetujui pemilik proyek (2 Jan 2027).
-- IMPACT : Tidak ada tabel atau kolom baru. Sebelum v1.15.2 pembaca Excel menyimpan kode huruf
--          apa adanya, misalnya &#8220; di tempat tanda kutip. Tiga kode diganti tandanya:
--            &#8211;  tanda pisah (30-31 Juli)
--            &#8220;  tanda kutip buka
--            &#8221;  tanda kutip tutup
--          di skenario (judul, kategori, aktor, prasyarat, langkah, hasil yang diharapkan),
--          salinan skenario per versi dan per UAT, dan masalah (judul, keterangan, langkah,
--          yang seharusnya, yang terjadi). Tulisan lain, tanggal ubah, dan nomor versi tetap.
--          Log aktivitas tidak disentuh, karena itu catatan kejadian.
-- SAFE   : Hanya baris yang memuat kodenya; aman dijalankan ulang.
-- ROLLBACK: tidak perlu, karena kodenya dan tandanya berarti sama. Isi lama ada di cadangan
--          yang dibuat sebelum migrasi.
-- ============================================================================

UPDATE test_cases
   SET title = REPLACE(REPLACE(REPLACE(title, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       category = REPLACE(REPLACE(REPLACE(category, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       actor_label = REPLACE(REPLACE(REPLACE(actor_label, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       preconditions = REPLACE(REPLACE(REPLACE(preconditions, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       test_steps_text = REPLACE(REPLACE(REPLACE(test_steps_text, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       expected_result = REPLACE(REPLACE(REPLACE(expected_result, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       updated_at = updated_at
 WHERE CONCAT_WS(' ', title, category, actor_label, preconditions, test_steps_text, expected_result) REGEXP '&#(8211|8220|8221);';

UPDATE test_case_revisions
   SET snapshot_json = REPLACE(REPLACE(REPLACE(snapshot_json, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D')
 WHERE snapshot_json REGEXP '&#(8211|8220|8221);';

UPDATE test_run_cases
   SET case_snapshot_json = REPLACE(REPLACE(REPLACE(case_snapshot_json, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D')
 WHERE case_snapshot_json REGEXP '&#(8211|8220|8221);';

UPDATE defects
   SET title = REPLACE(REPLACE(REPLACE(title, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       description = REPLACE(REPLACE(REPLACE(description, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       steps_to_reproduce = REPLACE(REPLACE(REPLACE(steps_to_reproduce, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       expected_behavior = REPLACE(REPLACE(REPLACE(expected_behavior, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       actual_behavior = REPLACE(REPLACE(REPLACE(actual_behavior, '&#8211;', _utf8mb4 X'E28093'), '&#8220;', _utf8mb4 X'E2809C'), '&#8221;', _utf8mb4 X'E2809D'),
       updated_at = updated_at
 WHERE CONCAT_WS(' ', title, description, steps_to_reproduce, expected_behavior, actual_behavior) REGEXP '&#(8211|8220|8221);';
