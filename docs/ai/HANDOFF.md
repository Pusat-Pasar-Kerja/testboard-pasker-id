# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2027-01-02 · versi / version v1.14.0 · cabang / branch develop._

## Mulai Cepat / Quick Start

1. `npm install`, lalu `npm run dev`: API di 127.0.0.1:8787, web di 127.0.0.1:5173, database lokal
   MariaDB 10.4 di port 3307 (`npm run db:status`). Tanpa database:
   `npm run dev:demo -w @testboard/web` (port 5174, data contoh).
   _Install, then run; demo mode needs no database._
2. Sebelum push: `npm run check` dan `npm run test:integration -w @testboard/api` harus lolos. Layar
   yang berubah dilihat di browser (1536 x 776, 1920 x 1080, 375 px). Bila layar itu ada di Panduan,
   buat ulang gambarnya: `npm run guide:screenshots -- <nama>` (nama berkas di
   `apps/web/public/panduan/id`; tanpa nama berarti semua, sekitar satu menit). Perubahan `.htaccess`
   diuji dulu di Apache lokal (`LESSONS.md`).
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

- v1.14.0 (2027-01-02), tanpa migrasi (ADR 0033). Kartu meja tidak butuh login tetapi nama wajib; nama
  yang belum ada ditulis di tempat (`POST /workshop/members`, paling banyak 30 per meja). Hasil Tidak
  Sesuai selalu menjadi masalah di Bug Reporting, begitu pula Tidak Bisa Dicoba karena halaman error
  (`isProblemResult` di `packages/shared/src/run-workflow.ts`, `apps/api/src/uat/problems.ts`), dengan
  pilihan "Sama dengan BUG-...". Formulir publik menanyakan Fitur yang dicentang Admin
  (`bugs.report_features` di `project_settings`), bukan Fase.
  _v1.14.0, no migration: tables need no sign-in but a name; failed results and error pages become
  problems by themselves, with a "same as" choice; the public form asks for the features an Admin
  ticked._
- Tampilan: halaman tidak lagi bisa digulir ke ruang kosong, menu kiri selalu sampai bawah layar,
  semua jendela memakai satu rangka (`components/ui/DialogFrame.tsx`), dan tombol kepala halaman di HP
  tersusun dua kolom (`even-buttons` di `styles.css`). Panduan punya bagian "Cara Memakai QR dan
  Tautan" (`/panduan#qr`).
  _No more empty space below pages, a left menu that always reaches the bottom, one frame for every
  dialog, header buttons in two columns on phones, and a QR section in the guide._
- Diperiksa sebelum rilis: seluruh tes web, API, paket bersama, dan integrasi. Setiap halaman, tab,
  jendela, dan menu (sekitar 320 layar per ukuran) diukur dengan skrip di 1536 x 776, 1920 x 1080, dan
  375 px, lalu fotonya dilihat; sekali lagi dengan nama yang panjang-panjang, di laptop 1366 dan 1280,
  dan di 1536 yang diperbesar 125% dan 150%. Semua 48 gambar Panduan diambil ulang.
  _Checked: every test suite; about 320 views per size measured by script at three sizes and looked
  at, then again with long names, on 1366 and 1280 laptops, and on 1536 zoomed to 125% and 150%; all
  48 guide pictures retaken._
- Repo ada di `Aplikasi TestBoard Pasker ID/`. Di sampingnya, di luar repo: `Data Karirhub/`
  (`1 Sumber dari Tim`, `2 Ekspor Live 1 Januari 2027`, `3 Siap Impor`, `Skrip/build_import.py`) dan
  `Arsip/`.
  _The repo lives in "Aplikasi TestBoard Pasker ID", with the Karirhub data and the archive beside
  it._
- Karirhub sudah diimpor ulang Pemilik di live dengan v1.13.0 (2027-01-02), dan jumlahnya sama dengan
  berkasnya: 20 Fitur, 903 skenario, 90 hasil uji, 74 masalah. Isinya diperiksa Pemilik lain hari.
  _The owner re-imported Karirhub live and the numbers match the files; the owner checks the contents
  another day._

## Sedang Dikerjakan / In Progress

- Tidak ada.
  _Nothing._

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
- Nama yang boleh dilewati di kartu meja (v1.0 sampai v1.13) membuat hasil tanpa pengisi; sejak
  v1.14.0 server menolaknya (`NAME_REQUIRED`). Jangan dilonggarkan tanpa bertanya.
  _Skippable names left results without a person; the server refuses them now, so do not relax that
  without asking._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan `update.sh`: pastikan `/testboard/api/v1/health` menyebut 1.14.0 dan
   Panduan live memuat bagian "Cara Memakai QR dan Tautan".
   _After update.sh, confirm health shows 1.14.0 and the live guide holds the QR section._
2. Bila Pemilik melaporkan isi Karirhub yang perlu dibetulkan: perbaiki di halamannya, atau lewat
   unduh, ubah, lalu impor lagi (kode yang sama diperbarui). Langkahnya di
   `docs/deploy/import-karirhub.md`.
   _If the owner finds Karirhub content to correct, edit it in place or download, change and import
   it again; the same codes are updated._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` untuk v1.14.0.
  _Run update.sh for v1.14.0._
- Bila formulir lapor publik sedang dibuka: buka Bug Reporting > Tampilan Publik, hapus centang Fitur
  yang belum boleh dilihat publik, lalu Simpan Tampilan Publik. Sebelum disimpan, formulirnya hanya
  menampilkan isian bebas.
  _If the public report form is open, go to Bug Reporting > Public View, untick what the public may
  not see yet and save; until then the form shows the free text only._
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
  `packages/shared/src/bulk-lists.ts`.
  _Bulk actions hold no rules of their own; a new rule goes into the shared functions once._
- `position: relative` untuk semua area gulir di `apps/web/src/styles.css` tetap ada; tanpa itu ruang
  kosong di bawah halaman muncul lagi (`LESSONS.md`).
  _Keep scroll areas relative in styles.css, or the empty space below pages comes back._

## Belum Diperiksa / Not Checked

- Halaman live yang butuh login dan kartu meja sungguhan: hanya Pemilik yang login, dan developer
  memeriksa live dengan membaca saja (health, bundle, halaman publik). Alur meja, hasil, dan formulir
  publik diuji di database lokal dan mode demo.
  _Signed-in live pages and real table cards; only the owner signs in and live checks only read. The
  flows were tested on the local database and in demo mode._
- Daftar yang kosong di data demo (Laporan Publik, Foto & Bukti, Riwayat Impor, Komentar) sudah
  dilihat di tiga ukuran dengan isi contoh satu baris, belum dengan puluhan baris.
  _Lists the demo leaves empty were looked at with one sample row each, not with dozens._
