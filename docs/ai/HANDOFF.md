# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2026-12-31 · versi / version v1.12.0 · cabang / branch develop._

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
   lama bila versi baru tidak sehat. Periksa: `/testboard/api/v1/health`.
   _The owner runs update.sh: backup, build, asks only when there are new migrations, rolls back on
   failure._

## Posisi Terakhir / Where It Stands

- v1.12.0 (2026-12-31) memindahkan Fase ke dalam Pengembangan di menu kiri, atas pilihan Pemilik:
  Semua Fitur, lalu Semua Fase dan folder setiap Fase (ADR 0031). Kolom Phase di workbook kini
  hanya saringan di Semua Fitur, bernama Fase Pengembangan. Semua Fitur memuat setiap Fitur
  proyek, termasuk yang sudah masuk Fase. Rinciannya di `CHANGELOG.md` dan `DECISIONS.md`.
  _v1.12.0 puts the phases inside Development in the left menu (ADR 0031); the workbook's Phase is
  only a filter now, and All Features lists every feature, those in a phase included._
- v1.12.0 juga memperbaiki Panduan yang dibuka langsung. Sejak v1.10.0 Apache mengalihkannya ke
  `/testboard/apps/web/dist/panduan/`, karena folder gambar Panduan bernama sama dengan halamannya.
  Aturan baru di `apps/web/public/.htaccess` diuji di Apache 2.4.58 lokal, dan uji `smoke` kini
  membuka Panduan langsung.
  _It also fixes the guide loaded directly (Apache redirected it to the build's inner path since
  v1.10.0); tested on a local Apache 2.4.58, and smoke now loads the guide directly._
- Live: v1.11.0 dengan migrasi 0023 (2026-12-31). v1.12.0 live setelah `./update.sh` berikutnya,
  tanpa migrasi. Di live, Semua Fitur baru berisi 4 Fitur (Fitur Fase 1), karena workbook belum
  pernah diimpor di sana.
  _Live runs v1.11.0 with migration 0023; v1.12.0 goes live with the next update.sh, no migration.
  Live lists only the 4 features of Fase 1 until the workbook is imported._

## Sedang Dikerjakan / In Progress

- Tidak ada. _Nothing._

## Sudah Dicoba dan Gagal / Tried and Failed

- Model v1.10.0 (workbook sebagai tabel induk tersendiri yang ditautkan ke Fitur) ditolak Pemilik
  dan diganti; jangan dihidupkan lagi. Folder Phase di menu (v1.11.0) diganti ADR 0031; jangan
  dikembalikan tanpa bertanya. Tabel `dev_item_features` dibiarkan sebagai catatan v1.10.0 dan
  tidak dipakai kode aplikasi lagi. Jebakan lainnya di `LESSONS.md`.
  _The v1.10.0 model was rejected and the v1.11.0 Phase folders were replaced by ADR 0031; revive
  neither without asking. dev_item_features stays as a record of v1.10.0, unused by the app._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan `./update.sh`: pastikan health menunjukkan 1.12.0 dan
   `/testboard/panduan` terbuka langsung tanpa dialihkan (hanya membaca, misalnya
   `curl -sI <alamat>/panduan`). Bagian Progres Pengembangan baru muncul di Beranda publik setelah
   ada Fitur yang dinyalakan.
   _After update.sh: confirm health 1.12.0 and the guide loading directly, read-only._
2. Putaran berikutnya dimulai dari permintaan Pemilik, lewat Putaran Fitur (`AGENTS.md` bagian 2),
   dengan pratinjau layar untuk setiap pilihan.
   _The next round starts from the owner's request, with a screen preview for every option._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `./update.sh` untuk v1.12.0. Tidak ada migrasi, jadi tidak ada pertanyaan "YA".
  _Run update.sh for v1.12.0; no migration, so no YA question._
- Mengimpor workbook di live sebagai Admin, setelah `./update.sh` (keputusan di `DECISIONS.md`).
  _Import the workbook on live as Admin after update.sh: rename the 4 live Fase 1 features exactly
  as the workbook (codes kept), import, check the preview (22 rows; 18 rows mark 16 new features,
  none on the Fase 1 rows), then apply: 20 features._
  1. Ganti nama dulu. Keempat Fitur Fase 1 di live sama dengan empat baris Fase 1 di workbook,
     tetapi namanya terpotong di 31 huruf. Pengembangan › Semua Fitur › buka Fiturnya › Ubah
     Fitur, salin Nama Fitur persis dari kolom Modul/Fitur di Excel, Kode Fitur tetap, lalu Simpan.
  2. Semua Fitur › Unduh / Impor › Impor Workbook Pengembangan, lalu pilih berkas Excel.
  3. Periksa pratinjau: 22 baris. Tanda "Fitur baru dicatat di Pengembangan (Belum Masuk Fase)" ada
     di 18 baris untuk 16 nama baru (dua nama punya dua baris), dan tidak ada di empat baris Fase 1.
     Bila ada, batalkan dan samakan dulu nama Fiturnya.
  4. Terapkan. Hasilnya 20 Fitur: 4 di Fase 1, 16 di Belum Masuk Fase. Nyalakan Tampilkan di Publik
     untuk Fitur yang boleh dilihat umum, lalu masukkan Fitur ke Fase lain lewat Masukkan Fitur.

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

## Belum Diperiksa / Not Checked

- Halaman live yang butuh login (Pengembangan, impor workbook, saklar publik, menu baru): hanya
  Pemilik yang login, dan developer memeriksa live dengan membaca saja (health, bundle, halaman
  publik).
  _Signed-in live pages; only the owner signs in, and live checks only read._
- v1.12.0 di live (menunggu `./update.sh`). _v1.12.0 on the live site, waiting for update.sh._
