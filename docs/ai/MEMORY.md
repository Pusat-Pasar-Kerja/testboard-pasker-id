# Memori Proyek / Project Memory - TestBoard Pasker ID

Posisi terakhir pekerjaan ada di [`HANDOFF.md`](HANDOFF.md); berkas ini memuat kondisi dan peta
proyek. Riwayat di [`HISTORY.md`](HISTORY.md), keputusan di [`DECISIONS.md`](DECISIONS.md), jebakan
di [`LESSONS.md`](LESSONS.md). Aturan kerja di [`../../AGENTS.md`](../../AGENTS.md) dan
[`../../CONTRIBUTING.md`](../../CONTRIBUTING.md).
_Where work stands is in HANDOFF.md; this file holds the state and the map._

_Terakhir diperbarui / Last updated: 2027-01-02 (v1.15.2: foto bukti di setiap halaman hasil uji, tabel
progres publik dengan sakelar per kolom; repo di folder `Aplikasi TestBoard Pasker ID/`)._

---

## Status / Status

- **Versi / Version:** v1.15.2 (teks besar rapi di HP, iPhone lama, kode huruf dari Excel; migrasi
  `0024`) dan v1.15.1 (label seragam) di atas v1.15.0 (foto bukti tampil di Fase, Fitur, skenario, UAT,
  dan daftar; tabel progres publik seperti sheet tim dengan sakelar per kolom; ADR 0034 dan 0035),
  dirilis 2027-01-02 di `develop` dan `main`. Di bawahnya v1.14.0 (kartu meja tanpa login dengan nama
  wajib, hasil yang bermasalah langsung masuk Bug Reporting, formulir publik menanyakan Fitur, satu
  rangka jendela; ADR 0033), v1.13.0 (tambah, ubah,
  dan hapus sekaligus di setiap daftar; ADR 0032), v1.12.2 (Hapus Proyek berhasil untuk proyek yang
  punya kelompok skenario terhubung ke Fitur), v1.12.1 (baris Semua Fitur bisa diklik, Panduan pulih
  sendiri di browser yang masih menyimpan pengalihan lama, impor besar selesai di latar belakang,
  impor ulang tanpa gambar ganda), v1.12.0 (Fase di dalam Pengembangan di menu kiri, ADR 0031;
  Panduan yang dibuka langsung tidak lagi dialihkan Apache) dan v1.11.0 (Pengembangan memakai Fitur
  yang sama dengan Fase; ADR 0030). Migrasi `0023_development_features.sql` menambah
  `dev_items.module_id` dan `modules.dev_public` lalu memasangkan baris v1.10.0 dengan Fitur-nya.
  Migrasi terakhir `0024_character_codes.sql` hanya mengganti kode huruf di teks hasil impor.
  Live v1.14.0 dengan migrasi `0023` (health 2027-01-02). Periksa lewat health. Deploy
  kembali ke versi lama bila migrasi gagal atau ditolak, jadi versi baru yang jalan berarti
  migrasinya lolos.
  _v1.15.2 tidies large text on phones, opens on old iPhones and brings migration 0024 (character codes
  in imported texts); v1.15.1 evens out labels; v1.15.0 shows evidence photos on every page with results
  and a public progress table with a switch per column. v1.14.0 was live with migration 0023 when they
  were released._
- **Foto bukti / Evidence photos (ADR 0034, v1.15.0):** API `apps/api/src/files/dto.ts`:
  `evidenceThumbs` memberi `evidence` untuk baris `GET /test-cases`, `GET /defects`, dan skenario di
  `GET /runs/:id` (satu kueri per halaman); `photoCounts` memberi `photos` per Fase dan Fitur di
  `GET /phases`; `evidencePlaceWhere` menyaring `GET /files` (`cycle`, `module`, `run`, `used`). Yang
  tampil hanya berkas `READY` dan `CLEAN` yang belum dihapus. Web: `components/evidence/`
  (`EvidenceStrip` untuk halaman Fase dan UAT, `EvidenceCell` dan `EvidenceMark` di daftar,
  `evidencePath()` ke Foto & Bukti yang sudah tersaring), `LatestResult` di
  `components/scenario/ScenarioResults.tsx`. Halaman baru yang memuat hasil uji atau masalah ikut
  menampilkan fotonya. Foto demo digambar di `mocks/demo-photos.ts`.
  _Lists carry their photos in one query per page, phases and folders carry totals, and the Evidence
  Center filters by place; a new page with results shows their photos too._
- **Pembaca Excel / Excel readers (v1.15.2):** server memakai `apps/api/src/imports/xlsx.ts`, Tambah
  Sekaligus memakai `apps/web/src/lib/read-sheet.ts`. Keduanya melewatkan isi sel ke `cellText()`
  (`packages/shared/src/tabular.ts`), dan `buildXlsx()` di berkas yang sama menulis kebalikannya, jadi
  unduhan yang diimpor lagi sama persis. Tesnya memakai `buildXlsx(..., { numbered: true })` di
  `apps/api/test/support/xlsx-fixture.ts` untuk menirukan berkas buatan openpyxl.
  _Both Excel readers pass cells through cellText(), the inverse of buildXlsx(), so a download imports
  back unchanged; the fixture's "numbered" option imitates openpyxl._
- **Browser lama / Old browsers (v1.15.2):** kode web dan paket bersama tidak memakai lookbehind; ESLint
  menolaknya. iPhone sebelum iOS 16.4 gagal memuat seluruh situs bila ada satu saja di berkas utama.
  _No lookbehind in the web code or the shared package; ESLint refuses it._
- **Ukuran teks / Text size (v1.15.2):** `lib/a11y.ts` mengubah ukuran huruf di `html` (90% sampai
  140%) dan menandai `data-large-text` sejak 112,5% (`LARGE_TEXT`); `public/a11y-boot.js` memasangnya
  sebelum halaman tampil, jadi kedua berkas harus sama (`a11y.test.ts`). Tata letak yang perlu tahu
  hurufnya membesar memakai varian `large-text:` (`styles.css`) atau container query, bukan `sm:`.
  Tombol bilah atas memakai `HEADER_TAP` (`layout/header-styles.ts`), kotak angka `StatTiles`
  (`components/charts/StatTile.tsx`), tombol di bawah judul `.even-buttons` (`styles.css`), dan nama
  panjang bergaris miring `SoftBreaks` (`components/ui/SoftBreaks.tsx`).
  _Text size scales the root font and sets data-large-text from 112.5%; a11y.ts and a11y-boot.js must
  agree. Layouts react through large-text: or container queries, never through sm:. StatTiles,
  .even-buttons and SoftBreaks already do._
- **Nama di meja dan hasil yang bermasalah / Names at the table and failed results (ADR 0033,
  v1.14.0):** kartu meja tidak butuh login, tetapi setiap jawaban, laporan, dan "Saya Juga
  Mengalami" wajib bernama (`NAME_REQUIRED`); nama yang belum ada ditulis lewat
  `POST /workshop/members` (`addTableName`, `TABLE_MEMBERS_MAX` 30). `isProblemResult()` di
  `packages/shared/src/run-workflow.ts` menentukan hasil mana yang menjadi masalah: `FAILED`, atau
  `BLOCKED` dengan alasan `PAGE`. `apps/api/src/uat/problems.ts` menyimpannya dalam transaksi yang
  sama dengan hasilnya, atau menambah "Saya Juga Mengalami" bila penguji memilih "Sama dengan
  BUG-..." (`same_as_defect_id`); `GET .../run-cases/:id/similar-problems` memberi daftar yang mirip.
  Siapa yang boleh mencatat: `answerableCases` di `uat/service.ts`, dibawa ke web sebagai
  `can_answer`. Web: `components/workshop/AnswerForms.tsx` (`TesterPicker`, `use-tester-name.ts`)
  untuk meja, `components/execution/ProblemChoice.tsx` untuk yang login, `lib/outbox.ts` untuk
  jawaban yang menunggu sinyal atau nama.
  _Tables need a name, never a sign-in. isProblemResult() decides once which results become
  problems; problems.ts saves them in the result's transaction or joins an open one._
- **Formulir publik / Public form (ADR 0033):** Fitur yang bisa dipilih ada di `project_settings`
  (`bugs.report_features`, diatur di tab Tampilan Publik, `components/bugs/ReportFeatures.tsx`).
  `null` berarti belum pernah dipilih, dan formulirnya hanya menampilkan isian bebas. Laporannya
  masuk ke `defects` yang sama (`source_kind` `PUBLIC`). Jawaban "Di halaman mana?" disimpan satu
  baris di atas uraiannya (`publicReportText`) dan dibaca kembali untuk kartu peninjauan
  (`publicReportPage`, `components/bugs/PublicReportsTab.tsx`).
  _The features the public may choose live in project_settings; never chosen shows the free text
  only. The page a reporter writes is one line above the description, read back for the review
  card._
- **Jendela / Dialogs (v1.14.0):** `components/ui/DialogFrame.tsx` satu-satunya rangka, dipakai
  `Dialog`, `ConfirmDialog`, dan `FormDialog`; yang harus selalu terlihat ditaruh di `pinned`. Area
  gulir mana pun diberi `position: relative` di `styles.css`. Di HP bilah aksi massal
  (`ui/BulkBar.tsx`) memberi ruang setinggi dirinya di bawah halaman. Kelompok tombol memakai kelas
  `even-buttons` (dua kolom sama lebar di HP), rentang tanggal lewat `formatPeriod()`, dan titik di
  antara dua keterangan lewat `DOT` (`lib/format.ts`).
  _One frame for every dialog; scroll areas are always relative; on phones the page leaves as much
  room as the bulk bar is high. Button groups use even-buttons, periods use formatPeriod(), and the
  dot between two facts is DOT._
- **Pengembangan / Development (ADR 0030 dan 0031, menggantikan sebagian ADR 0029):** Fitur
  (`modules`) dicatat di sini dulu; setiap baris workbook (`dev_items`) milik satu Fitur lewat
  `dev_items.module_id` (FK CASCADE); Phase hanya label dan saringan `?fase=` di Semua Fitur
  (bernama Fase Pengembangan). `dev_item_features` (v1.10.0) tidak
  dipakai lagi. Shared: `packages/shared/src/development.ts` (`DevFeatureDto`, `featureNameKey`,
  `devPercent(row, tests, kind)`, `latestDevRow`/`compareDevRows`: Update Terakhir, lalu waktu
  simpan, lalu ID), `suggestSheetFeature`/`isNamedSheet` di `import.ts`. API:
  `apps/api/src/development/` (`service.ts` membaca dan menghitung, `write.ts` mencatat Fitur
  dan menyimpan baris; `featureLookup` dan `recordFeatures` menolak kode atau nama yang sudah
  ada), `routes/development.ts` (`/development`, `/development/features[/:moduleId]`,
  `/development/public`, `/development/public-columns`, `/development/rows[/:rowId]`),
  `GET /public/development` (nama Fitur dan kolom yang menyala, dipilih hanya oleh
  `publicDevProject()`; pilihannya di `project_settings` `dev.public_columns`, diatur di
  `PublicColumnsDialog`, ditampilkan `components/public/ProgressTable.tsx`; ADR 0035),
  `transfer/import-development.ts` (cocok lewat Kode Fitur, Fitur
  barisnya, lalu nama; nama baru = Fitur baru berkode ID baris). "Masukkan Fitur" ke Fase:
  `POST /phases/:cycleId/features {module_ids}` (`FEATURE_NOT_RECORDED`). Impor skenario,
  masalah, dan transfer menahan baris Fitur yang belum tercatat (`FEATURE_NOT_RECORDED`,
  `new_modules`/`held_features`). `POST/PATCH /modules` ikut menolak nama yang sudah dipakai.
  Web: `pages/DevelopmentPage.tsx` (`/pengembangan`), `pages/DevFeaturePage.tsx`
  (`pengembangan/fitur/:moduleId`, baca saja untuk Pengguna; `pengembangan/:rowId` lama
  dialihkan), `components/development/` (`DevProgressBox` di atas skenario `FeaturePage`,
  `DevFeatureFormDialog`, `DevRowFormDialog`, `DevPublicSwitch`, `DeleteDevFeatureButton`,
  `HeldFeatures`), `components/public/PublicDevelopment.tsx` (`section#pengembangan` di Beranda
  publik), `lib/development.ts` (`heldFromSheets`, `suggestFeatureCode`), menu `DevelopmentNav`
  (Semua Fitur, lalu Semua Fase dan folder Fase sebagai `children`; ADR 0031) dan tombol Lihat
  Halaman Publik di `layout/SidebarNav.tsx`, demo `services/mock-development.ts`.
  QA % dan UAT % dari hasil terakhir skenario Fitur itu sendiri (QA tanpa UAT, UAT di dalam UAT);
  tanpa hasil, angka workbook dipakai. Semua anggota membaca; Admin dan QA Lead mengubah.
  _Every Fitur is recorded here first and each workbook row belongs to one; imports hold rows of
  an unrecorded Fitur; only switched-on Fitur show on the public home page._
- **Panduan / Guide (ADR 0029):** `pages/GuidePage.tsx`; gambar di bawah langkahnya lewat
  `components/guide/GuideShot.tsx` dari `apps/web/public/panduan/{id,en}/*.webp` (ukurannya di
  `shots.gen.ts`, dibuat skrip). Bagian "Memakai AI" hanya untuk yang masuk dengan akunnya sendiri:
  `PromptCard.tsx` dan `ai-prompts.ts` (perintah dibangun dari definisi impor, dijaga
  `ai-prompts.test.ts`). Gambar dibuat ulang dari mode demo dengan
  `npm run guide:screenshots [-- nama ...]`; lihat juga `LESSONS.md`. Cara memakai kartu meja dan
  tautan ada di `/panduan#qr`, ditautkan dari halaman depan publik dan tab Kelompok.
  _The guide's pictures come from demo mode by script; "Using AI" shows only after sign-in._
- **Hapus / Deleting (ADR 0028, ADR 0030):** logika di `apps/api/src/removal/` (files, scenario,
  feature, phase, defect, execution, account, project); rute DELETE di modules, cycles, test-cases,
  defects (+ komentar PATCH/DELETE), executions, suites, admin users/projects; `GET .../contents`
  untuk dialog. `DELETE /modules/:id?scope=` hanya mengeluarkan Fitur dari Fase (Keluarkan dari
  Fase; Fitur tetap ada); `DELETE /development/features/:id?problems_to=` (`deleteDevFeature`)
  satu-satunya yang menghapus Fitur, hanya bila tanpa skenario dan tanpa folder Fase. Demo: helper
  "Deleting" di `mock-data-source.ts`. Web: `components/phase/Delete*Button`,
  `components/development/DeleteDev*Button`, `FeatureFormDialog`, `components/bugs/CommentItem`,
  `components/admin/AccountActions`, `ProjectActions`. Fitur tanpa skenario dan folder tampil di Belum Masuk Fase (`phaseTree`).
  Hapus Proyek (`removal/project.ts`) mengosongkan tabel anaknya satu per satu, termasuk kelompok
  skenario, kartu meja, Fitur, dan Fase, sebelum `DELETE FROM projects`; kaskade dari baris proyek
  yang sedang dihapus ditolak MariaDB (v1.12.2, `LESSONS.md`).
  `test/project-delete.integration.test.ts` memeriksa setiap tabel yang punya kolom `project_id`.
  _Deletes live in apps/api/src/removal; every delete dialog explains its effect first. Deleting a
  project empties its child tables in a fixed order before the project row (v1.12.2)._
- **Aksi massal / Bulk actions (ADR 0032, v1.13.0):** aturan bersama di
  `packages/shared/src/bulk-lists.ts`: jenis daftar (`BULK_DELETE_KINDS`, `BULK_UPDATE_KINDS`,
  `BULK_CREATE_KINDS`), izin per jenis yang sama dengan route satu per satu, skema
  `bulkDeleteSchema`/`bulkUpdateSchema`/`bulkCreateSchema`, `prepareBulkRows` untuk tempelan, dan
  `bulkReasonOf`/`bulkCreateReasonOf` untuk nama alasan. API: `routes/bulk.ts`
  (`/projects/:code/bulk/:kind/delete|update|create`, `/admin/bulk/...`) dan `apps/api/src/bulk/`
  (satu transaksi, `SAVEPOINT bulk_item` per item, `dry_run` dibatalkan, `afterCommit` untuk berkas
  di disk; `update-handlers.ts`, `create-handlers.ts`); fungsi hapus di `removal/` dipakai route
  satu per satu maupun massal. Web: `components/bulk/BulkTools.tsx` (bilah, laporan, dan dialog
  dalam satu bentuk untuk setiap daftar), `bulk-verb.ts` (Hapus, Keluarkan, atau Buang per
  daftar), `BulkDeleteDialog` (pratinjau dari `dry_run`, pilihan seperti Fase tujuan, catatan per
  daftar), `BulkEditControl` (pilihan `confirm` untuk perubahan yang ditanyakan dulu),
  `BulkAddPanel` (tab Banyak Sekaligus lewat prop `many` di `FormDialog`, atau `ui/ManyTabs.tsx` di
  halaman dengan formulir sendiri), `lib/bulk-report.ts` (laporan "2 diubah · 1 dilewati"),
  `components/ui/BulkBar.tsx`, `hooks/use-row-selection.ts`,
  `hooks/use-select-matching.ts` (Pilih Semua Hasil Saringan, paling banyak 2.000),
  `lib/read-sheet.ts`, dan `lib/bulk-steps.ts` (200 item per permintaan). Demo:
  `services/mock-bulk.ts` berlatih pada salinan data. Tes: `bulk-lists.integration.test.ts`,
  `bulk-lists.test.ts`, `mock-bulk.test.ts`, `read-sheet.test.ts`, `v1-bulk-*.test.tsx`.
  _Shared rules in bulk-lists.ts; one transaction with a savepoint per item and dry runs that
  roll back; one BulkTools shape on every list; Add Many through FormDialog's many prop; the demo
  rehearses on a copy of its data._
- **Bukti wajib / Required evidence (ADR 0027):** aturan di skema bersama (`EVIDENCE_REQUIRED`):
  `executionCreateSchema` (FAILED), `defectCreateSchema`, `workshopResultSchema`,
  `workshopBugSchema`, `publicBugReportSchema.files`. Impor memakai `executionRecordSchema` dan
  `defectRecordSchema` (tanpa kewajiban). Berkas publik: `apps/api/src/files/public-claims.ts`
  (HMAC per proses, 30 berkas/jam per IP). Web: `PhotoPicker` + `usePhotoUploads(transport)`
  dipakai Mode Mudah dan formulir publik (`compact`); tim memakai `EvidenceUploader` dengan
  `required`/`hint`/`error`. Helper tes web: `apps/web/src/test/files.ts`.
  _The rule lives in the shared schemas; imports use the record schemas; public files carry an
  HMAC claim._
- **Tautan pendek / Short links (ADR 0026):** tabel `short_links` (kind UAT/BUGS/TABLE/FILE,
  target_key = kode kartu untuk TABLE); resolver `/api/v1/public/s/<kode>` (+ `/target`); rute web
  `/:code` (ShortLinkPage); tautan rahasia `<base>#<10>` diteruskan HomeGate ke reset-password.
  _One short_links table; the API resolves, the web route /:code handles any spelling._
- **Hapus UAT:** `apps/api/src/uat/delete.ts` memindahkan hasil ke run ROUTINE Fase skenario.
- **Label / Labels (ADR 0025):** teks locale yang label ditulis sudah dalam bentuk `titleCase()`;
  aturan "mana yang label" di `apps/web/src/i18n/labels.ts`, diperiksa `labels.test.ts`. Label baru
  harus lolos tes itu; kalimat tetap sentence case.
  _Labels are stored already title-cased; labels.test.ts checks every one._
- **Animasi tutup / Closing animations:** `useExitRef()` (salinan diam 180 ms) untuk elemen yang
  dilepas React; `closeDetails()` untuk menu `<details data-menu>`; akordeon lewat
  `startAccordionAnimations()` di main.tsx. Tes menyalakan reduce motion di `test/setup.ts`.
- **Tautan pendek / Short links (ADR 0024):** `/u/<kode>` dijawab Apache ke API
  (`/api/v1/public/share/<kode>?base=…`) dengan tag og milik UAT, lalu diteruskan ke
  `/publik/uat/<id>`; kode 6 huruf tanpa huruf mirip, dibuat sekali dan tidak pernah berubah.
  _Apache answers /u/<code> through the API with the UAT's own og tags, then redirects._
- **Hasil tanpa UAT / Results without a UAT (ADR 0021):** satu run `ROUTINE` ("Tanpa UAT") per Fase,
  dibuat saat "Catat hasil" pertama; semua tampilan UAT membaca `run_kind = 'UAT'` saja.
  _One routine run per Fase; UAT views read run_kind = 'UAT' only._

## Peta Proyek / Project Map

| Bagian / Part        | Lokasi / Location                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------- |
| Web (React + Vite)   | `apps/web/src` (pages, layout, components, services/mock)                                       |
| Teks / Texts         | `apps/web/src/i18n/locales/{id,en}/common.json`                                                 |
| API (Hono + mysql2)  | `apps/api/src` (routes, uat, imports, files, access)                                            |
| Bersama / Shared     | `packages/shared/src` (zod, enum, DTO)                                                          |
| Database             | `database/migrations` (MariaDB 10.4), baseline read-only                                        |
| Panduan / Guide      | `apps/web/src/pages/GuidePage.tsx`, `components/guide/`                                         |
| Gambar Panduan       | `apps/web/public/panduan/{id,en}/*.webp` (dibuat skrip)                                         |
| Skrip / Scripts      | `scripts/` (migrate, local-db, guide-screenshots, version-set)                                  |
| Deploy               | `ops/testboard.sh`, `.htaccess`, `apps/web/public/.htaccess`, `apps/web/src/lib/old-address.ts` |
| Keputusan arsitektur | `docs/adr/`                                                                                     |

## Menjalankan dan Memeriksa / Running and Checking

- `npm run dev` (API 8787 + web 5173, DB lokal 3307), `npm run check`,
  `npm run test:integration -w @testboard/api`.
- Mode demo tanpa database: `npm run dev:demo -w @testboard/web` (port 5174, data contoh; muat
  ulang halaman mengembalikan sesi ke awal, jadi berpindah halaman lewat klik).
  _Demo mode needs no database; a full reload resets its session._
- Tes integrasi berjalan di empat database sekaligus (`testboard_test`, `testboard_test_2` sampai
  `_4`), sekitar 25 detik.
  _The integration tests use four databases side by side._
- Gambar Panduan: `npm run guide:screenshots` (semua, sekitar satu menit) atau
  `npm run guide:screenshots -- fase uat` (hanya itu). Versi baru: `npm run version:set -- X.Y.Z`
  (semua `package.json` dan lockfile sekaligus).
  _Guide pictures and the version number each have their own script._
- Live: `/testboard/api/v1/health` (versi), `bash ops/testboard.sh smoke <url>` di server.

## Tertunda / Pending

- Kolom "VPS" di `docs/deploy/production-checklist.md` belum dicentang di repo.
- **Ekspor-impor / Export-import (ADR 0022):** format TestBoard sendiri di `apps/api/src/transfer/`
  (bukan penuntun impor lama); pratinjau lalu "Terapkan" dengan token unggahan 1 jam.
  _Own-format export/import in apps/api/src/transfer; preview, then apply with a 1-hour token._
- **Impor besar / Big imports (v1.12.1):** "Terapkan" menunggu 20 detik (`IMPORT_WAIT_MS` di
  `transfer/jobs.ts`); bila belum selesai, API menjawab 202 dengan `TransferJob` dan kerjanya
  berlanjut di server. Browser bertanya ke `GET /projects/:code/transfer/import/jobs/:job` tiap 2
  detik (`waitForImport` di `services/data-source.ts`). Satu impor berjalan per proyek (409
  `BUSY`); catatan job hanya di memori, hilang 1 jam setelah selesai atau saat API dinyalakan
  ulang. Berkas ZIP yang sudah terpasang di item yang sama dikenali dari SHA-256
  (`AttachedFiles`, `markAttached`) dan tidak disimpan lagi. Tes: `import-jobs.test.ts`,
  `transfer-background.integration.test.ts`, `transfer-files-again.integration.test.ts`.
  _Apply waits 20 s, then answers 202 with a job the browser polls; one import per project; jobs
  live in memory; ZIP files already on the item are known by SHA-256 and not stored again._
- **Hapus dan impor ulang Karirhub / Karirhub reset (2026-12-31, dibersihkan 2027-01-01):** berkas
  siap impor dan langkahnya ada di luar repo, di `../Data Karirhub/3 Siap Impor/`. Skrip
  pembuatnya, `../Data Karirhub/Skrip/build_import.py`, membaca workbook tim di folder
  "1 Sumber dari Tim" (data asli, tidak pernah di git). Ringkasan untuk developer:
  `docs/deploy/import-karirhub.md`. Percobaan pertama di v1.12.1 berhenti di Hapus Proyek (kelompok
  skenario dari impor Excel versi awal) dan dibatalkan seluruhnya; di v1.12.2 Pemilik menghapus
  proyeknya (2027-01-01), lalu mengimpor ulang keempat berkas di v1.13.0 (2027-01-02). Hasilnya sama
  dengan berkasnya: 20 Fitur, 903 skenario, 90 hasil uji dengan 125 berkas, 74 masalah dengan 78
  berkas, tanpa baris bermasalah. Berkas 18 MB diterima server depan.
  _The ready files and steps live outside the repo in ../Data Karirhub/3 Siap Impor/, built by
  ../Data Karirhub/Skrip/build_import.py from the team's workbooks; the first try stopped at the
  project delete and rolled back; on v1.12.2 the owner deleted the project and on v1.13.0 imported
  all four files again, with the numbers of the files and no refused rows._
