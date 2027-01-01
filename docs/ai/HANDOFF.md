# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2027-01-01 · versi / version v1.12.2 · cabang / branch develop._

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

- v1.12.1 (2027-01-01): browser yang menyimpan pengalihan 301 lama dari Panduan pulih sendiri
  (`lib/old-address.ts`); setiap baris Semua Fitur, tabel skenario, dan Bug Reporting bisa diklik
  (`ResponsiveTable` `linkColumn`); Terapkan impor yang lebih dari 20 detik dilanjutkan di server
  dengan kemajuan di jendela impor, satu impor per proyek (`transfer/jobs.ts`, `waitForImport`);
  impor ulang ZIP tidak lagi menggandakan gambar (dikenali dari SHA-256, `markAttached`).
  _v1.12.1: old guide redirects recover, every table row opens, slow imports carry on on the
  server with progress, one per project, and re-imported ZIPs no longer double their pictures._
- v1.12.2 (2027-01-01): Hapus Proyek Karirhub di live gagal dengan "Terjadi kesalahan" dan
  dibatalkan seluruhnya (data live utuh). Penyebabnya kelompok skenario dari impor Excel versi
  awal yang terhubung ke Fitur (errno 1452, `LESSONS.md`). `removeProject` kini menghapus kartu
  meja beserta anggotanya, kelompok skenario, Fitur, dan Fase sebelum baris proyek;
  `project-delete.integration.test.ts` memeriksa setiap tabel yang punya `project_id`.
  _v1.12.2: the live project delete failed and rolled back because of old scenario groups tied to
  a feature; the child tables now go before the project row, and a new test checks every table._
- Data Karirhub akan dihapus dan diimpor ulang oleh Pemilik (pilihan di `DECISIONS.md`). Empat
  berkas siap impor dan langkahnya (`0 Baca Dulu - Langkah Hapus dan Impor.txt`) ada di folder
  referensi pribadi `references/Siap Impor/` di luar repo. Skrip pembuatnya,
  `references/Skrip Siap Impor/build_import.py`, membaca workbook asli yang sama. Uji coba lokal
  2027-01-01: 20 Fitur, 903 skenario, 90 hasil, 82 masalah, tanpa galat.
  _The owner will delete and re-import the Karirhub data; the four ready files, the steps and the
  script live in the private references folder outside the repo._
- Live: v1.12.1 dengan migrasi 0023 (health 2027-01-01). v1.12.2 live setelah `./update.sh`
  berikutnya, tanpa migrasi.
  _Live runs v1.12.1; v1.12.2 goes live with the next update.sh, no migration._

## Sedang Dikerjakan / In Progress

- Tidak ada di kode. Pemilik melanjutkan reset Karirhub di live setelah update ke v1.12.2.
  _Nothing in the code; the owner carries on with the reset after updating to v1.12.2._

## Sudah Dicoba dan Gagal / Tried and Failed

- Model v1.10.0 (workbook sebagai tabel induk tersendiri yang ditautkan ke Fitur) ditolak Pemilik
  dan diganti; jangan dihidupkan lagi. Folder Phase di menu (v1.11.0) diganti ADR 0031; jangan
  dikembalikan tanpa bertanya. Tabel `dev_item_features` dibiarkan sebagai catatan v1.10.0 dan
  tidak dipakai kode aplikasi lagi. Jebakan lainnya di `LESSONS.md`.
  _The v1.10.0 model was rejected and the v1.11.0 Phase folders were replaced by ADR 0031; revive
  neither without asking. dev_item_features stays as a record of v1.10.0, unused by the app._
- Menyerahkan isi proyek ke kaskade `DELETE FROM projects` gagal untuk data lama (v1.12.2). Tabel
  anak dihapus dulu satu per satu; tabel baru yang menunjuk ke Fitur, Fase, atau kartu meja
  diperiksa oleh `project-delete.integration.test.ts`.
  _Leaving a project's rows to the cascade failed on old data; child tables go first, and the new
  test covers new tables too._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan update: pastikan health menunjukkan 1.12.2. Setelah Pemilik
   menghapus proyek, pastikan Karirhub hilang dari `/testboard/api/v1/public/bug-reporting` (hanya
   membaca).
   _After the update: confirm health 1.12.2; after the delete, confirm Karirhub is gone from the
   public list, read-only._
2. Bila Pemilik melaporkan hasil impor: cocokkan dengan angka di berkas langkahnya. Bila Periksa
   Berkas gagal karena ukuran (berkas terbesar 18 MB), batas unggahan server depan perlu dicari
   tahu dulu; hasil UAT tidak bisa dipecah karena setiap impor "UAT Baru" membuat UAT baru.
   _If the owner reports back, compare with the expected counts; an upload size refusal means the
   front server's limit must be found first, since the results file cannot be split._
3. Putaran berikutnya dimulai dari permintaan Pemilik, lewat Putaran Fitur (`AGENTS.md` bagian 2).
   _The next round starts from the owner's request, through the Feature round._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` untuk v1.12.2.
  Tidak ada migrasi, jadi tidak ada pertanyaan "YA".
  _Run the update for v1.12.2; no migration, so no YA question._
- Reset Karirhub mengikuti `0 Baca Dulu - Langkah Hapus dan Impor.txt`, mulai dari Langkah 2
  (Hapus Proyek) bila backup Langkah 1 sudah dibuat: Buat Proyek dengan kode dan nama yang sama,
  tambah anggota lagi, impor workbook, buat Fase 1-3 (`FASE-1` sampai `FASE-3`), Masukkan Fitur,
  lalu impor skenario, hasil UAT Fase 1 (UAT Baru), dan masalah.
  _Reset Karirhub with the steps file from step 2 when the backup exists: delete, create again,
  members, workbook, three phases, add features, then scenarios, Phase 1 results and problems._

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

- Halaman live yang butuh login (Pengembangan, impor, sakelar publik): hanya Pemilik yang login,
  dan developer memeriksa live dengan membaca saja (health, bundle, halaman publik).
  _Signed-in live pages; only the owner signs in, and live checks only read._
- Batas ukuran unggahan dan batas waktu server di depan Apache belum diketahui. Impor di latar
  belakang menjawab sebelum 20 detik, jadi batas waktu 60 detik tidak lagi berpengaruh; ukuran
  unggahan 18 MB belum pernah dicoba di live.
  _The front server's upload size and timeout limits are unknown; the background import answers
  within 20 seconds, but an 18 MB upload has never been tried on live._
- v1.12.2 di live (menunggu `./update.sh`). Lama Hapus Proyek di live belum diukur. Di database
  lokal, proyek uji yang lebih besar dari Karirhub (1.000 skenario, 500 hasil, 200 masalah, 1.100
  berkas, 50.000 catatan log) terhapus dalam 1,6 detik, jauh di bawah batas waktu server depan.
  _v1.12.2 on the live site, waiting for update.sh; the live delete time is unmeasured, but a local
  project larger than Karirhub was deleted in 1.6 seconds._
