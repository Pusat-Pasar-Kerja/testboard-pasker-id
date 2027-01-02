# TestBoard Pasker ID

Platform web multi-project untuk mendokumentasikan test case, merencanakan siklus UAT, menjalankan pengujian, menyimpan bukti uji, melacak bug, dan menyusun laporan. UI dua bahasa: **Indonesia** dan **English**.

> Status: **versi 1**, live di Pusat Pasar Kerja. Proyek tersusun seperti folder (Fase › Fitur › Skenario) dengan bagian Pengembangan di atasnya (tempat setiap Fitur dicatat lebih dulu bersama progres dari workbook tim; persentase QA dan UAT dihitung dari hasil uji, dan Fitur pilihan bisa tampil di Beranda publik dalam satu tabel seperti sheet tim, dengan sakelar untuk setiap kolomnya), UAT untuk acara uji bersama dengan kelompok bernomor meja dan kartu QR (peserta cukup memilih namanya, tanpa login), Mode Mudah untuk peserta, Bug Reporting yang menampung hasil uji yang tidak sesuai dan laporan masyarakat dalam satu daftar, foto atau berkas bukti yang wajib untuk setiap masalah dan hasil Tidak Sesuai dan langsung terlihat di halaman Fase, Fitur, skenario, dan UAT, Ubah dan Hapus untuk semua hal di halamannya masing-masing tanpa ada bukti uji yang hilang, kotak centang di setiap daftar untuk Ubah Sekaligus dan Hapus Sekaligus serta Tambah Banyak Sekaligus dari tempelan Excel dengan pratinjau, Unduh / Impor (Excel atau ZIP beserta foto) di setiap halaman data, tautan pendek (…/testboard/K7QM) dengan QR untuk semua yang dibagikan, Berita Acara dan Daftar hadir untuk acara UAT, menu Aksesibilitas lengkap (termasuk membacakan halaman), halaman publik, laporan untuk pimpinan, dan Panduan bergambar dalam bahasa sehari-hari. Riwayat perubahan ada di [`CHANGELOG.md`](CHANGELOG.md), spesifikasi awal di [`docs/blueprint/`](docs/blueprint/README.md), dan cara berkontribusi di [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Arsitektur

```text
apps/web          React + TypeScript + Vite + Tailwind + i18next  (SPA)
apps/api          Hono + Node.js + TypeScript                     (REST /api/v1)
packages/shared   Enum status, tipe kontrak API, helper bersama
database/         Schema baseline (read-only) + migrations baru
docs/             Blueprint + ADR keputusan
infra/, ops/      Docker DB lokal (opsional), contoh script deploy
```

- Produksi: Apache menyajikan hasil build `apps/web/dist`, API Node berjalan di `127.0.0.1` di balik reverse proxy, database `testboard` (MariaDB 10.4.32) di VPS, file bukti di storage privat di luar webroot.
- Prototype/demo: hanya frontend dengan data mock (`VITE_DEMO_MODE=true`), tanpa koneksi ke database produksi.

## Mulai development (Windows / macOS / Linux)

Prasyarat: Node.js 22.12+ (disarankan 24 LTS, lihat `.nvmrc`), npm, Git.

```bash
npm install
cp apps/api/.env.example apps/api/.env          # opsional, nilai default sudah aman untuk lokal
cp apps/web/.env.example apps/web/.env.local    # opsional; VITE_DEMO_MODE=false untuk memakai API lokal
npm run dev
```

- Web: http://127.0.0.1:5173 (request `/api` di-proxy ke API lokal)
- API: http://127.0.0.1:8787/api/v1/health

| Perintah                                          | Fungsi                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                                     | Menjalankan API + web sekaligus                                                |
| `npm run lint` / `npm run typecheck` / `npm test` | Pemeriksaan kualitas                                                           |
| `npm run build`                                   | Build shared, API (`apps/api/dist`), web (`apps/web/dist`)                     |
| `npm run check`                                   | Semua pemeriksaan di atas + format (dipakai CI)                                |
| `npm run db:init` / `db:start` / `db:stop`        | Database lokal MariaDB 10.4.32 (port 3307)                                     |
| `npm run db:migrate` / `db:seed`                  | Terapkan migration / isi data demo fiktif (lokal)                              |
| `npm run test:integration -w @testboard/api`      | Tes API terhadap database lokal (`testboard_test` sampai `testboard_test_4`)   |
| `npm run dev:demo -w @testboard/web`              | Mode demo tanpa database (port 5174, data contoh)                              |
| `npm run guide:screenshots`                       | Membuat ulang gambar Panduan dari mode demo; `-- fase uat` untuk sebagian saja |
| `npm run version:set -- X.Y.Z`                    | Mengubah versi di semua `package.json` dan `package-lock.json`                 |

Database lokal: MariaDB 10.4.32 (sama dengan VPS) tanpa Docker, cukup `npm run db:init` sekali lalu `npm run db:start`; lihat [`database/README.md`](database/README.md) dan [ADR 0003](docs/adr/0003-database-engine.md). **Jangan** memakai database VPS untuk development.

## Mode demo vs mode API

| Mode                                      | Cara                                                                                    | Data                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Demo** (default, juga untuk Cloudflare) | `VITE_DEMO_MODE=true`                                                                   | Fiktif di memori browser; tanpa login asli                                |
| **API** (lokal)                           | Buat `apps/web/.env.local` berisi `VITE_DEMO_MODE=false`, lalu `npm run db:seed` sekali | Database lokal MariaDB; login dengan akun di `.local-db/dev-accounts.txt` |

## Versioning & branch

- Semua pekerjaan di branch `develop`; `main` hanya berisi rilis dan dimajukan ke commit yang sama setelah CI hijau.
- **Satu rilis per putaran pengembangan**: seluruh putaran menjadi satu commit dengan satu tag SemVer (minor untuk fitur baru, patch untuk perbaikan). Aturan awal cabang dan tag: [`docs/adr/0001-repo-branch-versioning.md`](docs/adr/0001-repo-branch-versioning.md).

```bash
npm run version:set -- 1.10.1
git commit -am "..."
git tag -a v1.10.1 -m "v1.10.1"
git push origin develop v1.10.1
```

## Deploy ke VPS

Panduan langkah demi langkah tanpa sudo: [`docs/deploy/vps-deploy.md`](docs/deploy/vps-deploy.md). Semua operasi server lewat satu skrip:

```bash
bash ops/testboard.sh check     # periksa server (hanya membaca)
bash ops/testboard.sh setup     # sekali: folder data di luar web root, Node.js, cron
bash ops/testboard.sh deploy    # backup -> build -> migrasi (dengan persetujuan) -> restart -> uji keamanan
```

Checklist go-live: [`docs/deploy/production-checklist.md`](docs/deploy/production-checklist.md). Keputusan: [ADR 0010](docs/adr/0010-production-deploy.md).

## Keamanan data

Repo ini **publik**. Jangan commit `.env`, kredensial, workbook UAT asli, screenshot bukti nyata, atau data pribadi penguji. Lihat [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Roadmap

| Milestone    | Isi                                                                                                                           | Status                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| M0           | Repo, tooling, healthcheck API, adaptor mock, format error                                                                    | Selesai (`v0.1.0`)                                    |
| M1           | Design system, AppShell, layar prototype dengan data mock, bilingual                                                          | Selesai (`v0.2.0`)                                    |
| M2           | Auth + session (migration), project member, RBAC, test case CRUD + revisi                                                     | Selesai (`v0.3.0`)                                    |
| M3           | Cycle, run, execution append-only, dashboard latest status                                                                    | Selesai (`v0.4.0`)                                    |
| M4           | Bug tracking + workflow status + riwayat                                                                                      | Selesai (`v0.5.0`)                                    |
| M5           | Pipeline evidence multi-file (scan, optimasi, storage privat)                                                                 | Selesai (`v0.6.0`)                                    |
| M6           | Import XLSX/CSV/JSON (legacy & AI)                                                                                            | Selesai (`v0.7.0`)                                    |
| M7           | Laporan, hardening, deployment VPS                                                                                            | Selesai, berjalan di VPS (`v0.8.x`)                   |
| v1 1-4       | Konsol admin, pemulihan akun, tema, alat data + impor Karirhub                                                                | Selesai (`v0.9.0`-`v0.12.x`)                          |
| Workshop     | Selalu login, fase publik, kartu meja, Mode Mudah, papan, panduan                                                             | Selesai (`v0.12.3`-`v0.13.0`, ADR 0015-0016)          |
| Overhaul     | Tampilan baru, peran tiga tingkat, anggota meja, susunan seperti Drive, UAT, Bug Reporting                                    | Selesai (`v0.14.0`-`v1.0.0`, ADR 0017-0020)           |
| v1.x         | Hasil tanpa UAT, Unduh / Impor, hapus data pribadi, alat acara UAT, aksesibilitas, tautan pendek, bukti wajib, ubah dan hapus | Selesai (`v1.1.0`-`v1.9.0`, `v1.12.2`, ADR 0021-0028) |
| Pengembangan | Bagian Pengembangan dari workbook progres (diluruskan di v1.11.0), Panduan bergambar, Memakai AI                              | Selesai (`v1.10.0`, ADR 0029)                         |
| Fitur        | Pengembangan memakai Fitur yang sama dengan Fase, impor ditahan dulu, Progres Pengembangan di Beranda publik                  | Selesai (`v1.11.0`, ADR 0030)                         |
| Menu         | Fase di dalam Pengembangan, Panduan bisa dibuka langsung                                                                      | Selesai (`v1.12.0`, `v1.12.1`, ADR 0031)              |
| Massal       | Tambah, ubah, dan hapus sekaligus di setiap daftar, dengan pratinjau akibatnya                                                | Selesai (`v1.13.0`, ADR 0032)                         |
| Meja         | Kartu meja tanpa login dengan nama wajib, hasil yang bermasalah langsung masuk Bug Reporting, formulir publik per Fitur       | Selesai (`v1.14.0`, ADR 0033)                         |
| Foto         | Foto bukti tampil di Fase, Fitur, skenario, dan UAT; tabel progres publik seperti sheet tim dengan sakelar per kolom          | Selesai (`v1.15.0`, ADR 0034-0035)                    |
