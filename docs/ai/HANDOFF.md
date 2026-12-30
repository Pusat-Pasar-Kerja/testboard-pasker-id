# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2026-12-30 14.05 WIB · versi / version v1.10.0 · cabang / branch develop._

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

- v1.10.0 dirilis 2026-12-30 sebagai satu commit dan satu tag di `develop`; `main` dimajukan setelah
  CI hijau. Isinya: bagian Pengembangan (workbook progres sebagai induk Fitur, menu di atas Fase),
  Panduan bergambar dengan bahasa sehari-hari, bagian "Memakai AI" setelah login, serta `AGENTS.md`
  dan `docs/ai/` dari mind bank v4.7.0. Rinciannya di `CHANGELOG.md`, ADR 0029, dan `DECISIONS.md`.
  _v1.10.0 is one commit and one tag; details in the changelog, ADR 0029 and DECISIONS.md._
- Live tetap v1.9.0 sampai `./update.sh` dijalankan.
  _The live site stays on v1.9.0 until update.sh runs._

## Sedang Dikerjakan / In Progress

- Tidak ada. _Nothing._

## Sudah Dicoba dan Gagal / Tried and Failed

- Server http lokal untuk gambar Panduan ditolak Chrome; skripnya memakai CDP `Fetch`. Judul dengan
  `text-wrap: balance` memisahkan frasa; seluruh aplikasi memakai `pretty`. Rinciannya di `LESSONS.md`.
  _A local http server for the pictures and balanced headings both failed; see LESSONS.md._

## Langkah Berikutnya / Next Steps

1. Setelah Pemilik menjalankan `./update.sh`: pastikan health menunjukkan 1.10.0 dan halaman
   Pengembangan terbuka di live (hanya membaca).
   _After update.sh: confirm health 1.10.0 and the Development page, read-only._
2. Putaran berikutnya dimulai dari permintaan Pemilik, lewat Putaran Fitur (`AGENTS.md` bagian 2).
   _The next round starts from the owner's request, through the Feature round._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `./update.sh` di server dan menjawab "YA" untuk migrasi `0022`, lalu, sebagai Admin,
  mengimpor workbook progres Karirhub di halaman Pengembangan.
  _Run update.sh and answer YA for migration 0022, then import the progress workbook as an Admin._

## Jangan Disentuh / Do Not Touch

- Migrasi yang sudah berjalan (`0001`-`0022`) tidak pernah diubah; perubahan selalu lewat migrasi baru.
  _Applied migrations are never edited._
- Workbook asli (`*.xlsx`) dan data penguji tidak pernah masuk repo. Gambar Panduan hanya dari mode
  demo, dan `components/guide/shots.gen.ts` hanya dibuat oleh skripnya.
  _Real workbooks and tester data never enter the repo; guide pictures come from demo mode by script._

## Belum Diperiksa / Not Checked

- v1.10.0 di live (menunggu `./update.sh`).
  _v1.10.0 on the live site (waiting for update.sh)._
