# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2027-01-02 · versi / version v1.13.0 · cabang / branch develop._

## Mulai Cepat / Quick Start

1. `npm install`, lalu `npm run dev`: API di 127.0.0.1:8787, web di 127.0.0.1:5173, database lokal
   MariaDB 10.4 di port 3307 (`npm run db:status`). Tanpa database:
   `npm run dev:demo -w @testboard/web` (port 5174, data contoh).
   _Install, then run; demo mode needs no database._
2. Sebelum push: `npm run check` dan `npm run test:integration -w @testboard/api` harus lolos. Layar
   yang berubah dilihat di browser (1536 x 776, 1920 x 1080, 375 px). Bila layar itu ada di Panduan,
   buat ulang gambarnya: `npm run guide:screenshots -- <nama>` (nama berkas di
   `apps/web/public/panduan/id`). Perubahan `.htaccess` diuji dulu di Apache lokal (`LESSONS.md`).
   _Both must pass; look at changed screens at three sizes; retake the guide pictures they appear
   in; try .htaccess changes on a local Apache first._
3. Rilis, satu per putaran: `npm run version:set -- X.Y.Z`, perbarui `CHANGELOG.md`, `README.md`,
   dan `docs/ai/`, satu commit di `develop`, `git tag -a vX.Y.Z`. Sebelum push,
   `git fetch origin --tags` dan pastikan GitHub tidak punya commit atau tag yang belum ada di sini.
   Push `develop` dan tagnya; setelah CI hijau, `git push origin origin/develop:refs/heads/main`.
   _One release per round: version, docs, one commit, tag, compare with GitHub, push; main follows
   green CI._
4. Server: `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` (dijalankan Pemilik).
   Skrip membuat cadangan, build, meminta "YA" bila ada migrasi baru, lalu kembali sendiri ke versi
   lama bila versi baru tidak sehat. Periksa: `/testboard/api/v1/health`. Galat tak terduga API
   tercatat di `/home/testboard/testboard-data/logs/api.log` (baris `unhandled error`).
   _The owner runs update.sh: backup, build, asks only when there are new migrations, rolls back on
   failure; unexpected API errors are in the API log._

## Posisi Terakhir / Where It Stands

- v1.13.0 (2027-01-02): tambah, ubah, dan hapus sekaligus di setiap daftar (ADR 0032), tanpa
  migrasi. Setiap daftar punya kotak centang dan bilah yang sama (`apps/web/src/components/bulk/`).
  Hapus Sekaligus memanggil fungsi hapus yang sama dengan tombol satu per satu
  (`apps/api/src/removal/`) dalam satu transaksi, dengan `SAVEPOINT` per item; pratinjaunya
  (`dry_run`) menjalankan pekerjaan yang sama lalu membatalkannya. Tambah Banyak Sekaligus membaca
  tempelan, CSV, atau XLSX di browser (`lib/read-sheet.ts`) dengan pratinjau per baris. Mode demo
  punya versinya sendiri (`services/mock-bulk.ts`). Pilihan Pemilik dan rincian yang diputuskan
  developer ada di `DECISIONS.md`.
  _v1.13.0: bulk add, edit and delete on every list, no migration. Bulk delete reuses the single
  delete functions in one transaction with a savepoint per item, and its preview is a rolled-back
  run. Add Many reads pasted rows, CSV or XLSX in the browser. The demo has its own version._
- Diperiksa sebelum rilis: `npm run check` (shared 82, API 23, web 365 tes) dan tes integrasi (31
  berkas, 247 tes). Setiap daftar, bilah, dan dialog massal, termasuk dialog tanya-dulu, dilihat di
  1536 x 776, 1920 x 1080, dan 375 px lewat browser tanpa layar. Semua gambar Panduan dipotret ulang
  karena daftar kini punya kotak centang; gambar barunya `massal-pilih`, `massal-hapus`, dan
  `massal-tambah`.
  _Checked: the full check, the integration tests, and every bulk list, bar and dialog at three
  sizes. All guide pictures were retaken, three of them new._
- Repo ada di `Aplikasi/`. Di sampingnya, di luar repo: `Data Karirhub/` (`1 Sumber dari Tim`,
  `2 Ekspor Live 1 Januari 2027`, `3 Siap Impor`, `Skrip/build_import.py`) dan `Arsip/`. Berkas siap
  impor tanpa kembar: 20 Fitur, 903 skenario (32 gambar), 90 hasil (125), dan 74 masalah (78). Uji
  impor lokal dua kali bersih.
  _The repo lives in Aplikasi/, with the Karirhub data and the archive beside it; the ready files
  hold no duplicates and imported cleanly twice locally._
- Live: v1.12.2 dengan migrasi 0023 saat commit ini dibuat. v1.13.0 tidak membawa migrasi, jadi
  `update.sh` tidak meminta "YA".
  _Live ran v1.12.2 with migration 0023 when this was committed; v1.13.0 brings no migration._

## Sedang Dikerjakan / In Progress

- Tidak ada di kode.
  _Nothing in the code._

## Sudah Dicoba dan Gagal / Tried and Failed

- Model v1.10.0 (workbook sebagai tabel induk tersendiri yang ditautkan ke Fitur) ditolak Pemilik
  dan diganti; jangan dihidupkan lagi. Folder Phase di menu (v1.11.0) diganti ADR 0031; jangan
  dikembalikan tanpa bertanya. Tabel `dev_item_features` dibiarkan sebagai catatan v1.10.0 dan
  tidak dipakai kode aplikasi lagi.
  _The v1.10.0 model was rejected and the v1.11.0 Phase folders were replaced by ADR 0031; revive
  neither without asking. dev_item_features stays as a record of v1.10.0, unused by the app._
- Menyerahkan isi proyek ke kaskade `DELETE FROM projects` gagal untuk data lama (v1.12.2). Tabel
  anak dihapus dulu satu per satu, dan `project-delete.integration.test.ts` memeriksa setiap tabel
  yang punya `project_id`.
  _Leaving a project's rows to the cascade failed on old data; child tables go first, and a test
  covers every table with a project_id._
- Dua pratinjau hapus massal di mode demo yang berjalan bersamaan (StrictMode) saling menimpa
  salinan datanya, jadi demo menjalankan satu aksi massal sekaligus. Jebakan aksi massal lainnya
  ada di `LESSONS.md` (bagian v1.13.0).
  _Two demo previews at once overwrote each other's copies, so the demo runs one bulk action at a
  time; more bulk traps are in LESSONS.md._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan `update.sh`: pastikan `/testboard/api/v1/health` menyebut 1.13.0 dan
   bundle web memuat "Hapus Sekaligus".
   _After update.sh, confirm health shows 1.13.0 and the web bundle holds the bulk bar._
2. Bila Pemilik melaporkan hasil impor ulang Karirhub: cocokkan pratinjaunya dengan berkas langkah
   (Ditambah 20; 903 dengan 32 berkas; 90 dengan 125; 74 dengan 78; semuanya Bermasalah 0). Bila
   Periksa Berkas gagal karena ukuran (berkas terbesar 18 MB), cari tahu dulu batas unggahan server
   depan; hasil UAT tidak bisa dipecah karena setiap impor "UAT Baru" membuat UAT baru.
   _Compare the owner's previews with the steps file; a size refusal means finding the front
   server's upload limit first, since the results file cannot be split._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` untuk v1.13.0.
  _Run update.sh for v1.13.0._
- Impor ulang Karirhub mengikuti berkas langkah "0 Baca Dulu" di folder
  `Data Karirhub/3 Siap Impor/`, mulai Langkah 3: Buat Proyek KARIRHUB, tambah anggota lagi, impor
  workbook, buat Fase 1-3 (`FASE-1` sampai `FASE-3`), Masukkan Fitur, lalu impor skenario, hasil
  UAT Fase 1 (UAT Baru), dan masalah. Kini anggota bisa ditambah sekaligus dengan tempelan.
  _Re-import Karirhub with the steps file from step 3; members can now be added in one paste._
- Tim menghapus baris kembar KH-DEV-005 dan KH-DEV-006 di workbook progresnya sendiri; bila tidak,
  impor workbook berikutnya menambah baris progres kembar lagi.
  _The team deletes the old twin rows from its own workbook, or the next import adds them again._

## Jangan Disentuh / Do Not Touch

- Migrasi yang sudah berjalan (`0001`-`0023`) tidak pernah diubah; perubahan lewat migrasi baru.
  _Applied migrations are never edited._
- Workbook asli (`*.xlsx`) dan data penguji tidak pernah masuk repo, termasuk nama dari isinya di
  tes. Gambar Panduan hanya dari mode demo, dan `components/guide/shots.gen.ts` hanya dibuat oleh
  skripnya.
  _Real workbooks and tester data never enter the repo, names in tests included; guide pictures come
  from demo mode by script._
- `DirectorySlash Off` dan `RewriteOptions AllowNoSlash` di `apps/web/public/.htaccess` tetap ada.
  Tanpa keduanya, Panduan yang dibuka langsung dialihkan Apache ke alamat dalam build (v1.12.0).
  _Keep both lines in the build's .htaccess, or Apache redirects the guide to the inner path._
- Aksi massal tidak punya aturan sendiri: hapus memakai `apps/api/src/removal/`, ubah dan tambah
  memanggil fungsi route-nya (`apps/api/src/bulk/`), dan jenis daftar serta izinnya ada di
  `packages/shared/src/bulk-lists.ts`. Aturan baru ditulis di sana sekali, untuk tombol satu per
  satu dan aksi massal sekaligus.
  _Bulk actions hold no rules of their own; a new rule goes into the shared functions once, for the
  single buttons and the bulk actions alike._

## Belum Diperiksa / Not Checked

- Halaman live yang butuh login (Pengembangan, impor, aksi massal): hanya Pemilik yang login, dan
  developer memeriksa live dengan membaca saja (health, bundle, halaman publik).
  _Signed-in live pages, bulk actions included; only the owner signs in, and live checks only read._
- Daftar Komentar, Foto & Bukti, Riwayat Impor, dan Laporan Publik hanya diperiksa lewat tes. Data
  demo tidak memilikinya, jadi tampilannya di tiga ukuran belum dilihat.
  _The comment, evidence, import history and public report lists were checked by tests only; the
  demo has none to look at._
- Batas ukuran unggahan dan batas waktu server di depan Apache belum diketahui; unggahan 18 MB
  belum pernah dicoba di live.
  _The front server's upload and timeout limits are unknown; an 18 MB upload was never tried live._
- Impor ulang Karirhub di live belum dilaporkan Pemilik.
  _The owner has not reported the live re-import yet._
