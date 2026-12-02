-- ============================================================================
-- 0017 - Nama resmi "TestBoard Pasker ID"
-- STATUS : Disetujui pemilik proyek (2 Des 2026).
-- IMPACT : Nama situs di Pengaturan situs diganti hanya bila nilainya masih yang lama,
--          "TestBoard PASKER ID", jadi nama yang sudah diubah Super Admin tidak tertimpa.
--          Bila belum pernah disimpan, nama bawaan baru di kode yang dipakai. Perubahan
--          dicatat di log aktivitas.
-- SAFE   : UPDATE dengan syarat nilai lama, dibandingkan persis (BINARY, karena collation
--          general_ci tidak membedakan huruf besar/kecil); aman dijalankan ulang.
-- ROLLBACK (hanya dev):
--   UPDATE system_settings SET value_json = '"TestBoard PASKER ID"' WHERE setting_key = 'site.name';
-- ============================================================================

INSERT INTO audit_logs (project_id, actor_id, entity_type, entity_id, action_code,
                        old_values_json, new_values_json)
SELECT NULL, NULL, 'system_setting', 0, 'UPDATE',
       JSON_OBJECT('site.name', 'TestBoard PASKER ID'),
       JSON_OBJECT('site.name', 'TestBoard Pasker ID')
  FROM system_settings
 WHERE setting_key = 'site.name'
   AND BINARY JSON_UNQUOTE(value_json) = 'TestBoard PASKER ID';

UPDATE system_settings
   SET value_json = '"TestBoard Pasker ID"'
 WHERE setting_key = 'site.name'
   AND BINARY JSON_UNQUOTE(value_json) = 'TestBoard PASKER ID';
