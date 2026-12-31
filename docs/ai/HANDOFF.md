# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2026-12-31 · versi / version v1.11.0 · cabang / branch develop._

## Mulai Cepat / Quick Start

1. `npm install`, lalu `npm run dev`: API di 127.0.0.1:8787, web di 127.0.0.1:5173, database lokal
   MariaDB 10.4 di port 3307 (`npm run db:status`). Tanpa database: `npm run dev:demo -w @testboard/web`
   (port 5174, data contoh).
   _Install, then run; demo mode needs no database._
2. Sebelum push: `npm run check` dan `npm run test:integration -w @testboard/api` harus lolos. Layar
   yang berubah dilihat di browser (1536 x 776, 1920 x 1080, 375 px). Bila layar itu ada di Panduan,
   buat ulang gambarnya: `npm run guide:screenshots -- <nama>` (nama berkas di `apps/web/public/panduan/id`).
   _Both must pass; look at changed screens at three sizes; retake the guide pictures they appear in._
3. Rilis, satu per putaran: `npm run version:set -- X.Y.Z`, perbarui `CHANGELOG.md`, `README.md`, dan
   `docs/ai/`, satu commit di `develop`, `git tag -a vX.Y.Z`. Sebelum push, `git fetch origin --tags`
   dan pastikan GitHub tidak punya commit atau tag yang belum ada di sini. Push `develop` dan tagnya;
   setelah CI hijau, `git push origin origin/develop:refs/heads/main`.
   _One release per round: version, docs, one commit, tag, compare with GitHub, push; main follows
   green CI._
4. Server: `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` (dijalankan Pemilik). Skrip
   membuat cadangan, build, meminta "YA" sebelum migrasi, lalu kembali sendiri ke versi lama bila
   versi baru tidak sehat. Periksa: `/testboard/api/v1/health`.
   _The owner runs update.sh: backup, build, asks before migrations, rolls back on failure._

## Posisi Terakhir / Where It Stands

- v1.11.0 (2026-12-31) meluruskan v1.10.0 atas permintaan Pemilik: baris workbook adalah progres
  milik Fitur yang sama dengan di Fase. Pengembangan adalah induk pertama dan mencatat semua Fitur;
  Fase hanya bisa memasukkan Fitur yang sudah tercatat; impor skenario dan masalah menahan Fitur yang
  belum tercatat; Beranda publik punya bagian Progres Pengembangan dengan saklar per Fitur.
  Rinciannya di `CHANGELOG.md`, ADR 0030, dan `DECISIONS.md`.
  _v1.11.0 corrects v1.10.0: workbook rows are progress of the same features a phase holds; details
  in the changelog, ADR 0030 and DECISIONS.md._
- Live masih v1.10.0 sampai `./update.sh` dijalankan. Migrasi 0023 sudah diterapkan di database
  lokal dan diuji dua kali di database tes.
  _Live stays on v1.10.0 until update.sh; migration 0023 ran locally and twice in the test database._

## Sedang Dikerjakan / In Progress

- Tidak ada. _Nothing._

## Sudah Dicoba dan Gagal / Tried and Failed

- Model v1.10.0 (workbook sebagai tabel induk tersendiri yang ditautkan ke Fitur) ditolak Pemilik
  dan diganti; jangan dihidupkan lagi. Tabel `dev_item_features` dibiarkan sebagai catatan v1.10.0
  dan tidak dipakai kode aplikasi lagi. Jebakan lainnya di `LESSONS.md`.
  _The v1.10.0 model was rejected and replaced; do not revive it. dev_item_features stays as a
  record of v1.10.0, unused by the application code._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan `./update.sh`: pastikan health menunjukkan 1.11.0, halaman
   Pengembangan terbuka, dan Beranda publik tetap tampil (hanya membaca). Bagian Progres
   Pengembangan baru muncul di publik setelah ada Fitur yang dinyalakan.
   _After update.sh: confirm health 1.11.0, the Development page and the public home, read-only._
2. Putaran berikutnya dimulai dari permintaan Pemilik, lewat Putaran Fitur (`AGENTS.md` bagian 2),
   dengan pratinjau layar untuk setiap pilihan.
   _The next round starts from the owner's request, with a screen preview for every option._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `./update.sh` dan menjawab "YA" untuk migrasi `0023`. Bila workbook belum diimpor di
  live, impor sebagai Admin di Pengembangan: 22 baris menjadi 20 Fitur (dua nama punya dua baris),
  dan nama yang sama dengan Fitur yang sudah ada digabung ke Fitur itu. Lalu nyalakan saklar
  Tampilkan di Publik untuk Fitur yang boleh dilihat umum.
  _Run update.sh and answer YA for 0023; import the workbook if it is not in yet; switch on the
  features the public may see._

## Jangan Disentuh / Do Not Touch

- Migrasi yang sudah berjalan (`0001`-`0023`) tidak pernah diubah; perubahan selalu lewat migrasi baru.
  _Applied migrations are never edited._
- Workbook asli (`*.xlsx`) dan data penguji tidak pernah masuk repo, termasuk nama dari isinya di tes.
  Gambar Panduan hanya dari mode demo, dan `components/guide/shots.gen.ts` hanya dibuat oleh skripnya.
  _Real workbooks and tester data never enter the repo, names in tests included; guide pictures come
  from demo mode by script._

## Belum Diperiksa / Not Checked

- v1.11.0 di live (menunggu `./update.sh`), termasuk hasil migrasi 0023 pada data live.
  _v1.11.0 on the live site, including migration 0023 on live data (waiting for update.sh)._
