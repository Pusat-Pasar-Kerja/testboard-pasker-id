# Panduan Kontribusi

Aturan kerja di repo TestBoard Pasker ID. Spesifikasi awal ada di [`docs/blueprint/`](docs/blueprint/README.md), keputusan arsitektur di [`docs/adr/`](docs/adr/). Baca keduanya sebelum mengubah alur atau skema data.

## Aturan repo

1. **Repo ini publik.** Jangan pernah meng-commit file `.env`, kredensial, workbook UAT asli (`*.xlsx` selain template contoh), foto bukti nyata, nama atau email penguji, maupun alamat IP server.
2. **Semua pekerjaan di branch `develop`.** `main` hanya menerima rilis yang sudah lulus CI, karena server menarik `main` langsung ke folder publiknya.
3. **Setiap commit yang di-push diberi tag SemVer** (lihat [ADR 0001](docs/adr/0001-repo-branch-versioning.md)): patch untuk perbaikan, minor untuk fitur, major untuk perubahan yang tidak cocok dengan versi sebelumnya. Versi di semua `package.json` selalu sama dengan tag.
4. **Jangan menyambung ke database produksi** dan jangan men-deploy sendiri. `database/baseline/` hanya untuk dibaca; perubahan skema selalu lewat migrasi baru di `database/migrations/`. Migrasi yang sudah berjalan tidak pernah diubah.
5. **Semua teks antarmuka lewat i18n** (`apps/web/src/i18n/locales/{id,en}`), dengan kunci yang sama di kedua bahasa. Tidak ada teks yang ditulis langsung di JSX.
6. **ID BIGINT dikirim sebagai string** di JSON. Query database (MariaDB 10.4, [ADR 0003](docs/adr/0003-database-engine.md)) selalu memakai prepared statement dan dibatasi per proyek.
7. **Komentar kode** menjelaskan alasannya, singkat, dalam bahasa Inggris. Keputusan penting ditulis sebagai ADR, lalu dirujuk dari kode.

## Melanjutkan pekerjaan

Developer berikutnya mulai dari dua berkas ini:

1. [`docs/ai/HANDOFF.md`](docs/ai/HANDOFF.md): posisi terakhir pekerjaan, yang belum selesai, langkah berikutnya, serta cara menjalankan dan merilis.
2. [`AGENTS.md`](AGENTS.md): aturan kerja lengkap proyek ini.

Kondisi dan peta proyek ada di `docs/ai/MEMORY.md`, keputusan Pemilik di `docs/ai/DECISIONS.md`, dan jebakan teknis di `docs/ai/LESSONS.md`.

## Alur kerja

1. Kerjakan satu milestone dalam satu waktu. Sebelum mulai, tuliskan file yang akan diubah dan tes yang akan ditambah.
2. Setiap perubahan punya tes. Bug yang diperbaiki mendapat tes yang mencegahnya muncul lagi.
3. `npm run check` (format, lint, typecheck, tes, build) dan `npm run test:integration -w @testboard/api` harus lulus sebelum push.
4. Perbarui `CHANGELOG.md` untuk setiap rilis, dengan bahasa yang dipahami pemakainya.

## Perintah

```bash
npm install          # sekali di awal
npm run dev          # API (127.0.0.1:8787) + web (127.0.0.1:5173)
npm run check        # format, lint, typecheck, tes, build
```
