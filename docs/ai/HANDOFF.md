# Serah Terima / Handoff - TestBoard Pasker ID

Satu halaman, ditimpa setiap kali pekerjaan ditutup. Tanpa kredensial dan data pribadi. Bisa dipakai
developer dengan atau tanpa AI.
_One page, overwritten whenever work closes. No credentials or personal data. Works for a developer
with or without AI._

_Diperbarui / Updated: 2027-01-02 · versi / version v1.15.2 · cabang / branch develop._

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

- v1.15.0 (2027-01-02), tanpa migrasi. Foto bukti tampil di halaman Fase, folder Fitur, skenario, UAT,
  dan setiap daftar; Foto & Bukti bisa disaring menurut Fase, Fitur, UAT, dan tempat dipakainya
  (ADR 0034). Sebelumnya fotonya ada, tetapi hanya di balik setiap hasil uji, sehingga Pemilik mengira
  fotonya tidak ikut diimpor.
  _v1.15.0, no migration: evidence photos show on every page with results; they were there before, but
  only behind each single result._
- Progres Pengembangan di halaman depan publik menjadi satu tabel seperti sheet tim. Setiap kolom punya
  sakelar di Pengembangan > Semua Fitur > Atur Kolom; Product Owner dan Prioritas mati sejak awal, dan
  Tindak Lanjut tidak pernah bisa tampil (ADR 0035).
  _The public progress is one table like the team's sheet, with a switch for every column; people and
  priorities start off, follow-up notes can never show._
- Diperiksa sebelum rilis: seluruh tes web, API, paket bersama, dan integrasi; semua layar yang berubah
  dilihat di tiga ukuran wajib, di laptop yang diperbesar 125%, dan di 1280 sampai 768, juga dengan
  salinan lokal dari data Karirhub yang sama. Gambar Panduan yang berubah diambil ulang (54 berkas).
  _Checked: every test suite; all changed screens at the three sizes, at 125% and on widths in between,
  also on a local copy of the same Karirhub data; changed guide pictures retaken._
- v1.15.1 (2027-01-02), tanpa migrasi: label yang belum memakai huruf judul dibetulkan di semua halaman,
  pemeriksa labelnya diperketat, dan tanggal target yang pendek di tabel progres publik satu baris.
  _v1.15.1, no migration: the last labels without title capitals, a stricter label check, and short
  target dates on one line._
- v1.15.2 (2027-01-02), dengan migrasi `0024`: teks yang diperbesar rapi di HP (58 halaman, empat ukuran
  teks, empat lebar HP), situs terbuka di iPhone sebelum iOS 16.4, dan kode huruf seperti `&#8220;` dari
  berkas Excel dibaca sebagai tandanya. Migrasinya membersihkan kode yang sudah tersimpan: di salinan
  lokal data Karirhub 71 skenario (Fase 2 dan 3) dan keterangan 23 masalah.
  _v1.15.2 with migration 0024: larger text is tidy on phones, the site opens on iPhones before iOS
  16.4, and character codes from Excel files become their characters; the migration cleans the stored
  ones, 71 scenarios and 23 problems on a local copy._
- Live v1.14.0 dengan migrasi `0023` saat v1.15.2 dirilis. Pemilik sudah membuka 4 Fitur Fase 1, UAT
  Fase 1, dan Bug Reporting untuk umum, jadi tabel progres yang baru langsung tampil sesudah
  `update.sh`.
  _v1.14.0 was live; the owner has made four features, the Fase 1 UAT and Bug Reporting public, so the
  new table shows right after update.sh._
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

1. Setelah Pemilik menjalankan `update.sh`: pastikan `/testboard/api/v1/health` menyebut 1.15.2 dan
   Panduan live memuat "Melihat Foto Bukti" (`/testboard/panduan#foto-bukti`). Versi baru yang jalan
   berarti migrasi `0024` lolos; contohnya terlihat di skenario UAT-LPP-001 (tanda kutip di judul).
   _After update.sh, confirm health shows 1.15.2 and the live guide holds the photo section; scenario
   UAT-LPP-001 shows real quotation marks in its title._
2. Bila Pemilik melaporkan foto yang tetap tidak tampil: bandingkan jumlah di Foto & Bukti (saringan
   Dipakai di: Hasil Uji) dengan salinan lokal (125 foto pada 76 hasil). Hanya berkas yang lolos
   pemeriksaan yang tampil.
   _If photos are still missing live, compare the Evidence Center's count with the local copy._
3. Bila Pemilik melaporkan isi Karirhub yang perlu dibetulkan: perbaiki di halamannya, atau lewat
   unduh, ubah, lalu impor lagi (kode yang sama diperbarui). Langkahnya di
   `docs/deploy/import-karirhub.md`.
   _If the owner finds Karirhub content to correct, edit it in place or download, change and import
   it again; the same codes are updated._

## Menunggu Pemilik / Waiting for the Owner

- Menjalankan `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh` untuk v1.15.2 (sekaligus
  memuat v1.15.0 dan v1.15.1), lalu mengetik `YA` untuk migrasi `0024`.
  _Run update.sh for v1.15.2, which brings v1.15.0 and v1.15.1 along, and answer YA for migration 0024._
- Merapikan isi tabel progres publik, atau mematikan kolomnya lewat Atur Kolom. Keempat Fitur yang
  tampil tertulis Sudah Rilis, sedangkan Dev % dan QA % masih 0 dan UAT % dihitung dari semua skenario
  (termasuk yang belum diuji). Sebelum membuka Fitur lainnya: satu Fitur Sudah Rilis berprogres 0%, dan
  beberapa nama memuat catatan dalam kurung.
  _Tidy what the public table shows, or switch columns off: the four public features say Released while
  Dev and QA are 0 and UAT % counts untested scenarios; among the others one released feature is at 0%
  and some names carry notes in brackets._
- Tim menghapus baris kembar KH-DEV-005 dan KH-DEV-006 di workbook progresnya sendiri; bila tidak,
  impor workbook berikutnya menambah baris progres kembar lagi.
  _The team deletes the old twin rows from its own workbook, or the next import adds them again._

## Jangan Disentuh / Do Not Touch

- Migrasi yang sudah berjalan (`0001`-`0024`) tidak pernah diubah; perubahan lewat migrasi baru.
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
- Foto hasil uji di live: hanya terlihat setelah login, jadi jumlahnya baru dibuktikan di salinan lokal
  dari berkas impor yang sama. Foto masalah terlihat di halaman publik live.
  _Result photos on the live site show only after signing in, so their number is proven on a local copy;
  photos of problems were seen on the live public page._
- Daftar yang kosong di data demo (Laporan Publik, Riwayat Impor, Komentar) sudah dilihat di tiga
  ukuran dengan isi contoh satu baris, belum dengan puluhan baris.
  _Lists the demo leaves empty were looked at with one sample row each, not with dozens._
