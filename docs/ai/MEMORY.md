# Memori Proyek / Project Memory - TestBoard Pasker ID

Posisi terakhir pekerjaan ada di [`HANDOFF.md`](HANDOFF.md); berkas ini memuat kondisi dan peta
proyek. Riwayat di [`HISTORY.md`](HISTORY.md), keputusan di [`DECISIONS.md`](DECISIONS.md), jebakan
di [`LESSONS.md`](LESSONS.md). Aturan kerja di [`../../AGENTS.md`](../../AGENTS.md) dan
[`../../CONTRIBUTING.md`](../../CONTRIBUTING.md).
_Where work stands is in HANDOFF.md; this file holds the state and the map._

_Terakhir diperbarui / Last updated: 2026-12-30 (v1.10.0 dirilis; live setelah `./update.sh`)._

---

## Status / Status

- **Versi / Version:** v1.10.0 (Pengembangan, Panduan bergambar, Memakai AI; ADR 0029), dirilis
  2026-12-30 di `develop` dan `main`. Migrasi terakhir `0022_development_items.sql` hanya menambah
  tabel `dev_items` dan `dev_item_features`. Live tetap v1.9.0 (migrasi `0021`) sampai Pemilik
  menjalankan `./update.sh`; periksa lewat health. Deploy kembali ke versi lama bila migrasi gagal
  atau ditolak, jadi versi baru yang jalan berarti migrasinya lolos.
  _v1.10.0 is released; the live site stays on v1.9.0 until the owner runs update.sh._
- **Pengembangan / Development (ADR 0029):** satu baris workbook progres = induk Fitur dari Fase
  mana pun; fasenya hanya label. Shared: `packages/shared/src/development.ts` (tahap, status,
  prioritas, `devPercent`, `sumDevTests`), kolom impor/ekspor `DEV_ITEM_COLUMNS`, izin
  `devitem.write` (Admin; semua anggota melihat). API: `apps/api/src/development/` (`service.ts`
  membaca dan menghitung, `write.ts` menyimpan), `routes/development.ts` di
  `/api/v1/projects/:projectCode/development`, `transfer/import-development.ts`: impor ulang
  memperbarui menurut ID; sel teks kosong di kolom yang ada mengosongkan nilainya, kolom yang tidak
  ada dibiarkan. Web: `pages/DevelopmentPage.tsx` (`/pengembangan`), `pages/DevItemPage.tsx`,
  `components/development/`, `hooks/development-queries.ts`, `lib/development.ts`, menu kiri
  `DevelopmentNav` di `layout/SidebarNav.tsx` (di atas Fase), demo `services/mock-development.ts`.
  QA % dan UAT % dihitung dari hasil terakhir skenario Fitur yang ditautkan (QA tanpa UAT, UAT di
  dalam UAT); tanpa hasil, angka workbook tetap dipakai. Progres dan Dev % diisi tim.
  _A workbook row heads features in any Fase; QA and UAT percentages are computed, the rest typed._
- **Panduan / Guide (ADR 0029):** `pages/GuidePage.tsx`; gambar di bawah langkahnya lewat
  `components/guide/GuideShot.tsx` dari `apps/web/public/panduan/{id,en}/*.webp` (ukurannya di
  `shots.gen.ts`, dibuat skrip). Bagian "Memakai AI" hanya untuk yang masuk dengan akunnya sendiri:
  `PromptCard.tsx` dan `ai-prompts.ts` (perintah dibangun dari definisi impor, dijaga
  `ai-prompts.test.ts`). Gambar dibuat ulang dari mode demo dengan
  `npm run guide:screenshots [-- nama ...]`; lihat juga `LESSONS.md`.
  _The guide's pictures come from demo mode by script; "Using AI" shows only after sign-in._
- **Hapus / Deleting (ADR 0028):** logika di `apps/api/src/removal/` (files, scenario, feature,
  phase, defect, execution, account, project); rute DELETE di modules, cycles, test-cases, defects
  (+ komentar PATCH/DELETE), executions, suites, admin users/projects; `GET .../contents` untuk
  dialog. Demo: helper "Deleting" di `mock-data-source.ts`. Web: `components/phase/Delete*Button`,
  `FeatureFormDialog`, `components/bugs/CommentItem`, `components/admin/AccountActions`,
  `ProjectActions`. Fitur tanpa skenario dan folder tampil di Belum Masuk Fase (`phaseTree`).
  _Deletes live in apps/api/src/removal; every delete dialog explains its effect first._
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

| Bagian / Part        | Lokasi / Location                                              |
| -------------------- | -------------------------------------------------------------- |
| Web (React + Vite)   | `apps/web/src` (pages, layout, components, services/mock)      |
| Teks / Texts         | `apps/web/src/i18n/locales/{id,en}/common.json`                |
| API (Hono + mysql2)  | `apps/api/src` (routes, uat, imports, files, access)           |
| Bersama / Shared     | `packages/shared/src` (zod, enum, DTO)                         |
| Database             | `database/migrations` (MariaDB 10.4), baseline read-only       |
| Panduan / Guide      | `apps/web/src/pages/GuidePage.tsx`, `components/guide/`        |
| Gambar Panduan       | `apps/web/public/panduan/{id,en}/*.webp` (dibuat skrip)        |
| Skrip / Scripts      | `scripts/` (migrate, local-db, guide-screenshots, version-set) |
| Deploy               | `ops/testboard.sh`, `.htaccess`, `apps/web/public/.htaccess`   |
| Keputusan arsitektur | `docs/adr/`                                                    |

## Menjalankan dan Memeriksa / Running and Checking

- `npm run dev` (API 8787 + web 5173, DB lokal 3307), `npm run check`,
  `npm run test:integration -w @testboard/api`.
- Mode demo tanpa database: `npm run dev:demo -w @testboard/web` (port 5174, data contoh; muat
  ulang halaman mengembalikan sesi ke awal, jadi berpindah halaman lewat klik).
  _Demo mode needs no database; a full reload resets its session._
- Gambar Panduan: `npm run guide:screenshots` (semua, sekitar 7 menit) atau
  `npm run guide:screenshots -- fase uat` (hanya itu). Versi baru: `npm run version:set -- X.Y.Z`
  (semua `package.json` dan lockfile sekaligus).
  _Guide pictures and the version number each have their own script._
- Live: `/testboard/api/v1/health` (versi), `bash ops/testboard.sh smoke <url>` di server.

## Tertunda / Pending

- Kolom "VPS" di `docs/deploy/production-checklist.md` belum dicentang di repo.
- **Ekspor-impor / Export-import (ADR 0022):** format TestBoard sendiri di `apps/api/src/transfer/`
  (bukan penuntun impor lama); pratinjau lalu "Terapkan" dengan token unggahan 1 jam.
  _Own-format export/import in apps/api/src/transfer; preview, then apply with a 1-hour token._
