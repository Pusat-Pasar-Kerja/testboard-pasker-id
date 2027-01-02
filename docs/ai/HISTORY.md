# Riwayat / History - TestBoard Pasker ID

Walkthrough proyek per rilis, urut dari yang paling lama (rilis baru ditambahkan di bawah).
Rincian teknis ada di `CHANGELOG.md`; riwayat sebelum v1.0.0 diringkas.
_The project's walkthrough by release, oldest first (new releases go at the bottom); details in
CHANGELOG.md; history before v1.0.0 in short._

---

## v0.1.0 - v0.25.0 - 2026-11-19 sampai 2026-11-24

- **Permintaan / Request:** alat UAT dan bug tracking untuk Pusat Pasar Kerja dengan blueprint
  awal, lalu masukan Pemilik bertahap: konsol admin, mode workshop dengan kartu meja QR, struktur
  seperti Google Drive, penugasan fitur, kepala dan kaki halaman yang simetris, pratinjau tautan.
- **Perubahan / Change:** milestone M0-M7, perombakan v0.14-v0.20, Drive v0.22, penugasan v0.23,
  kepala halaman v0.24, pratinjau tautan v0.25.
- **Persetujuan / Approval:** lewat percakapan dengan Pemilik; ADR 0001-0020.

## v1.0.0 - v1.1.0 - 2026-11-24

- **Permintaan / Request:** menetapkan versi 1; kaki halaman yang ramping; Panduan tanpa sidebar; UX
  per peran.
- **Perubahan / Change:** v1.0.0 (kaki ramping, Panduan halaman baca, kembali ke halaman terakhir),
  v1.1.0 (Pengguna mulai di Tugas saya, daftar menyesuaikan ruang, Saring lebih lanjut, legenda
  langkah, nama tidak terpotong).
- **Persetujuan / Approval:** Pemilik menetapkan v1.0.0 dan menyerahkan keputusan UX.

## v1.2.0 - 2026-12-02

- **Permintaan / Request:** pelajari mind bank; semua harus terasa disusun manusia; nama resmi
  "TestBoard Pasker ID"; export-import di semua fitur; hasil dan bukti tanpa UAT; Reported By
  (nama + email); audit kebutuhan.
- **Persetujuan / Approval:** tiga putaran pertanyaan, semua tercatat di `DECISIONS.md`.
- **Rencana / Plan:** v1.2.0 jejak AI + nama + pratinjau JPEG; v1.3.0 hasil tanpa UAT + Reported By;
  v1.4.0 export-import; v1.5.0 alat acara UAT; v1.6.0 Title Case, aksesibilitas, privasi, animasi.

## v1.3.0 - 2026-12-02

- **Permintaan / Request:** skenario dan bukti bisa dikerjakan tanpa UAT; satu tempat data; "Reported
  By" satu nama + email (tidak perlu diisi bila sudah masuk).
- **Perubahan / Change:** migrasi 0018; run rutin per Fase; tab Hasil + kolom "Hasil terakhir";
  "Dilaporkan oleh" di halaman catat hasil; email peserta meja sekali dengan persetujuan; halaman
  `/privasi` mengikuti UU 27/2022; centang persetujuan di lapor publik; halaman baru mulai dari atas;
  nama meja yang tetap tidak dibuat ulang (email dan penugasan tidak hilang).
- **Persetujuan / Approval:** pilihan Pemilik di putaran pertanyaan 2026-12-02 (lihat DECISIONS.md).

## v1.4.0 - 2026-12-02

- **Permintaan / Request:** ekspor-impor di semua fitur; link foto di Excel yang mengacu ke TestBoard.
- **Perubahan / Change:** Unduh / Impor (Excel atau ZIP) di Fase, Fitur, Semua skenario, Bug Reporting,
  UAT, tab Hasil; Unduh semua (ZIP streaming); impor skenario, hasil (Tanpa UAT atau UAT baru), masalah,
  UAT, akun; halaman berkas untuk link foto; Data pribadi (ADR 0023). Tanpa migrasi.
- **Persetujuan / Approval:** putaran pertanyaan v1.4.0 (email utuh, tujuan hasil dipilih saat impor,
  impor UAT lengkap, alat hapus data pribadi).

## v1.5.0 - 2026-12-02

- **Permintaan / Request:** putaran roadmap 2026-12-02: pratinjau JPEG + QR + tautan pendek per UAT,
  Berita Acara UAT (penanda tangan diketik Admin per UAT), Daftar hadir tanpa sertifikat; Pemilik
  meminta semuanya dikerjakan sekaligus (v1.5.0 dan v1.6.0 dikerjakan berurutan).
- **Perubahan / Change:** migrasi 0019 (3 kolom NULL di `test_runs`), route `uat-event.ts`
  (Berita Acara, tautan, gambar 1200x630 dicek sharp, halaman og), aturan `.htaccess` untuk `/u/`,
  kartu Bagikan UAT, tab Dokumen acara, halaman cetak Berita Acara dan Daftar hadir (Arial, angka
  sejajar, tanggal WIB, tanggal ID ditulis lengkap).
- **Persetujuan / Approval:** isi roadmap disetujui Pemilik pada 2026-12-02; detail UX diserahkan.

## v1.6.0 - 2026-12-02

- **Permintaan / Request:** roadmap 2026-12-02 bagian terakhir: Title Case (EN) / PUEBI (ID) lewat
  `titleCase()`, menu aksesibilitas lengkap, animasi tutup; dikerjakan langsung setelah v1.5.0.
- **Perubahan / Change:** `titleCase()` di shared, 766 label ID dan 808 label EN ditulis ulang,
  tes locale; nama tombol/status di kalimat disamakan; Bacakan (Web Speech API), Filter Warna,
  Pemandu Baca, Kursor Besar, Sembunyikan Gambar; animasi tutup untuk dialog, laci, menu,
  notifikasi, tab, akordeon, halaman. Tanpa migrasi.
- **Persetujuan / Approval:** isi roadmap disetujui Pemilik; keputusan UX diserahkan (aturan label,
  pilihan filter, cara animasi).

## v1.7.0 - 2026-12-02

- **Permintaan / Request:** UAT perlu bisa dihapus, dan semua tautan yang dibagikan memakai versi
  pendek, sependek mungkin.
- **Perubahan / Change:** migrasi 0020 (`short_links`); tautan 4 karakter untuk UAT, Bug Reporting,
  kartu meja, link berkas Excel/ZIP; aktivasi/reset 10 karakter setelah `#`; pengaturan Alamat
  Tautan Pendek; Hapus UAT dengan hasil pindah ke Tanpa UAT; aturan Apache untuk `/K7QM`.
- **Persetujuan / Approval:** putaran pertanyaan 2026-12-02: hasil pindah ke Tanpa UAT, Admin &
  Super Admin, bentuk `…/testboard/K7QM`.

## v1.8.0 - 2026-12-02

- **Permintaan / Request:** "Laporkan Masalah" perlu bisa melampirkan foto atau berkas sebagai bukti,
  dan itu wajib di semua fitur.
- **Perubahan / Change:** unggahan foto/berkas di formulir publik (bukti HMAC per berkas, batas per
  IP); minimal satu bukti untuk setiap masalah baru dan setiap hasil Tidak Sesuai (tim, Mode Mudah,
  publik); Mode Mudah menerima dokumen; alasan penolakan berkas ditampilkan; tombol kamera hanya di
  perangkat sentuh; Panduan dan Bantuan menyebut "wajib". Tanpa migrasi.
- **Persetujuan / Approval:** putaran pertanyaan 2026-12-02: "Masalah + hasil Tidak Sesuai",
  "Foto + dokumen".

## v1.9.0 - 2026-12-02

- **Permintaan / Request:** Fitur belum bisa diubah dari halamannya; semua hal (Skenario, Fase,
  Fitur, Bug Reporting, UAT, akun, anggota) wajib bisa ditambah, diubah, dan dihapus di halaman
  detailnya; asal fitur "Aduan user (Phase 1)" ditanyakan. Pemilik meminta keputusan UX diambil
  developer lalu dilaporkan.
- **Perubahan / Change:** Ubah/Hapus di halaman Fitur, Fase, Skenario, Masalah, Proyek; baris
  Peserta, Akun, Kelompok Skenario, Komentar, Hasil Uji; fitur tanpa Fase di Belum Masuk Fase;
  saringan Fitur di Bug Reporting; migrasi 0021 (`users.deleted_at`).
- **Persetujuan / Approval:** Pemilik menyerahkan keputusan ("sesuaikan dengan UX yang paling
  benar, lalu report").

## v1.10.0 - 2026-12-30

- **Permintaan / Request:** memasang mind bank lebih dulu; menjadikan workbook "Update Progress
  Pengembangan Ekosistem Aplikasi Karirhub" bagian baru, karena workbook itu "HEAD dari FITUR yang
  berkaitan dengan FASE tetapi tidak mengikat", dengan submenu di panel kiri proyek di atas Fase;
  Panduan yang detail dengan tangkapan layar dan bahasa sehari-hari; serah terima yang bisa dipakai
  developer dengan atau tanpa AI; panduan memakai AI untuk yang sudah login, di TestBoard dan di
  mind bank; semuanya satu rilis ("KURANGI BANYAKNYA VERSION").
- **Perubahan / Change:** `AGENTS.md` dan `docs/ai/` (mind bank v4.6.0, lalu v4.7.0); bagian Pengembangan
  (migrasi 0022, ADR 0029): menu per Phase, halaman daftar dan modul, Atur Fitur, QA % dan UAT %
  otomatis dari hasil uji, impor workbook dan unduhan Excel; Panduan dengan 16 gambar per bahasa
  dari mode demo (`npm run guide:screenshots`), bagian Pengembangan, dan bagian Memakai AI dengan
  empat contoh perintah; label formulir masalah yang awam; perbaikan tampilan (dialog panjang bisa
  digulir, angka sejajar, menu tidak terpotong, baris akun, tanpa kata yatim);
  `npm run version:set`.
- **Persetujuan / Approval:** Pemilik memilih "Induk Fitur", "Per Phase", "Impor Lalu Diubah", dan
  "Pengguna Biasa" (2026-12-30) serta satu rilis untuk seluruh putaran. Rincian tampilan diputuskan
  developer dan dilaporkan (`DECISIONS.md`).
- **Catatan / Notes:** live setelah Pemilik menjalankan `./update.sh` (migrasi 0022), lalu Admin
  mengimpor workbook di Pengembangan.

## v1.11.0 - 2026-12-31

- **Permintaan / Request:** Pemilik menyatakan v1.10.0 "SUDAH LIVE TAPI SALAH": modul di workbook
  adalah Fitur yang sama dengan yang ada di dalam Fase. Susunannya Pengembangan (induk pertama) ›
  Fase (induk kedua) › UAT › Bug Reporting, dan Bug Reporting bisa berdiri sendiri atau dilaporkan
  dari UAT. Satu Fitur boleh ada di beberapa Fase, tetapi wajib tercatat di Pengembangan lebih dulu.
  Isi workbook tercatat semua, setiap Fitur punya saklar untuk tampil di Beranda publik, ruang kerja
  punya jalan ke halaman publik, dan Fitur yang sudah ada ikut masuk Pengembangan. Penutupnya:
  "LANJUTKAN HINGGA SEMUA LENGKAP FITUR MENDUKUNG PENGGUNAAN!"
- **Perubahan / Change:** Pengembangan memakai Fitur yang sama dengan Fase (migrasi 0023, ADR 0030):
  menu Semua Fitur dan folder per Phase, kotak Progres Pengembangan di halaman Fitur, Tambah, Ubah,
  dan Hapus Fitur di Pengembangan, dialog Masukkan Fitur dan tombol Keluarkan dari Fase di halaman
  Fase. Impor workbook mencocokkan nama dan membuat Fitur baru di Belum Masuk Fase; impor skenario
  dan masalah menahan baris yang menyebut Fitur yang belum tercatat. Beranda publik mendapat bagian
  Progres Pengembangan dengan saklar per Fitur, dan panel kiri mendapat tombol Lihat Halaman Publik.
  Panduan diperbarui (17 gambar per bahasa), dan migrasi 0023 punya tes sendiri.
- **Persetujuan / Approval:** Pemilik memilih "Seperti Ini", "Satu Fitur, Dua Baris", "Belum Masuk
  Fase", dan "Pindahkan Otomatis", lalu "Ditahan Dulu", "Fitur", "Fase, Tahap, Target", dan "Sebelum
  Ringkasan UAT" (2026-12-30). Rincian tampilan diputuskan developer dan dilaporkan
  (`DECISIONS.md`).
- **Catatan / Notes:** live setelah Pemilik menjalankan `./update.sh` dan menjawab "YA" untuk
  migrasi 0023, yang memindahkan baris v1.10.0 ke Fitur tanpa menghapus apa pun.

## v1.12.0 - 2026-12-31

- **Permintaan / Request:** Pemilik bertanya, "harusnya di 'Pengembangan' di 'Semua Fitur' itu
  harusnya ada semua fitur/modul gak sih?", dan mengusulkan "sekalian yang fase itu jadi
  sub-section di bawah 'Pengembangan'". Saat memeriksa v1.11.0 di live, `/testboard/panduan` yang
  dibuka langsung ternyata dialihkan ke `/testboard/apps/web/dist/panduan/` dan berakhir di
  "Halaman Tidak Ditemukan".
- **Perubahan / Change:** menu kiri punya satu kelompok Pengembangan: Semua Fitur, lalu Semua Fase
  dan folder setiap Fase (ADR 0031). Folder dari kolom Phase di workbook keluar dari menu; kolom
  itu tetap menjadi saringan di Semua Fitur, bernama Fase Pengembangan. Panduan, tur, dan
  bantuan diperbarui, dan semua gambar Panduan diambil ulang. Untuk Panduan,
  `apps/web/public/.htaccess` mematikan pengalihan garis miring Apache (`DirectorySlash Off`) dan
  membiarkan aturan SPA melihat folder tanpa garis miring (`RewriteOptions AllowNoSlash`);
  `ops/testboard.sh smoke` membuka Panduan langsung. Diuji di Apache 2.4.58 lokal (versi yang sama
  dengan server): aturan lama mengulang galatnya, aturan baru membuka Panduan, gambar, dan tautan
  `#masuk`, dan semua path rahasia tetap tertutup.
- **Persetujuan / Approval:** Pemilik memilih "Fase di Dalam Pengembangan (Disarankan)" dan "Gabung
  dengan Menu" (satu rilis untuk menu dan perbaikan Panduan), menjawab "Belum Pernah" untuk impor
  workbook di live, dan menyetujui pelajaran Apache masuk mind bank ("Tambahkan (Disarankan)").
  Untuk impor di live, Pemilik memastikan empat Fitur Fase 1 sama dengan empat baris Fase 1 di
  workbook ("Ya, Sama Semua (Disarankan)") dan memilih nama dari workbook ("Nama Workbook
  (Disarankan)"). Rincian tampilan diputuskan developer dan dilaporkan (`DECISIONS.md`).
- **Catatan / Notes:** Semua Fitur di live baru berisi 4 Fitur karena workbook belum diimpor;
  kodenya sudah memuat setiap Fitur proyek. Pemilik juga bertanya apakah Fitur yang sudah masuk
  Fase hilang dari Semua Fitur; jawabannya tidak, Semua Fitur memuat setiap Fitur. Nama keempat
  Fitur di live terpotong di 31 huruf, jadi namanya diganti dulu sebelum impor supaya tidak ada
  Fitur kembar; langkahnya di `HANDOFF.md`. Kesalahan Panduan ada sejak v1.10.0, saat folder
  gambar Panduan ditambahkan. Live setelah `./update.sh`, tanpa migrasi baru.

## v1.12.1 - 2027-01-01

- **Permintaan / Request:** setelah menjalankan `./update.sh` untuk v1.12.0, Pemilik bertanya apa
  yang belum selesai, "KAN GW MINTA SEMUA DALAM SATU RILIS!?". Semua isi v1.12.0 sudah live. Saat
  memeriksa live, browser uji yang pernah membuka Panduan ketika masih rusak ternyata masih
  dialihkan ke `/testboard/apps/web/dist/panduan/` oleh pengalihan 301 yang tersimpan di browser.
- **Perubahan / Change:** `apps/web/src/lib/old-address.ts` berjalan paling awal di `main.tsx`:
  alamat di dalam folder build dikembalikan ke alamat aslinya dengan `history.replaceState`, lalu
  alamat itu dimuat sekali dengan `fetch(..., { cache: 'reload' })` supaya browser menimpa
  pengalihan lamanya. AGENTS.md bagian 10 kini memuat pertanyaan "apakah sama dengan yang sudah
  ada" dan pratinjau layar untuk setiap pilihan, yang tertinggal di v1.12.0.
- **Persetujuan / Approval:** Pemilik memilih "Rilis Kecil v1.12.1 (Disarankan)" dan menyetujui
  pelajarannya masuk mind bank ("Tambahkan (Disarankan)").
- **Catatan / Notes:** server sudah benar sejak v1.12.0 (`curl` mendapat 200); yang tertinggal
  hanya browser yang menyimpan 301. Di mode demo, alamat lama berpindah sendiri ke Panduan. Live
  setelah `./update.sh`, tanpa migrasi.

- **Permintaan kedua / Second request:** "KOK EACH MODUL/FITUR DI SEMUA FITUR GAKBISA DIKLIK SIH".
  Hanya kolom ID yang menjadi tautan, dan Fitur tanpa baris progres menampilkan "–" di sana.
  _Only the ID column was a link, and features without progress rows show "–" there._
- **Perubahan / Change:** Semua Fitur bisa dibuka dari nama Fitur atau dari bagian lain barisnya.
  `ResponsiveTable` mendapat `linkColumn` dan klik baris, jadi tabel skenario dan Bug Reporting ikut
  bisa diklik. Kontrol di baris, dialog dari baris, klik dengan tombol pengubah, dan memilih teks
  tidak membuka halaman (`ResponsiveTable.test.tsx`, 5 tes). Ejaan "saklar" menjadi "sakelar".
  _Rows open from the name or anywhere else on the row, in every ResponsiveTable; controls,
  dialogs, modifier clicks and text selection do not navigate; "saklar" is spelled "sakelar"._
- **Permintaan ketiga / Third request:** "GIMANA KALAU DELETE DULU SEMUA DATANYA TERUS GW IMPORT
  BARU ... SIAPIN DATA YANG SIAP IMPOR, BERIKAN GW STEP-BY-STEP JUGA! CARA DELETE ALL-NYA JUGA".
  Pemilik memilih hapus proyek lalu buat ulang, skenario Fase 2 versi "... 3", hasil UAT Fase 1
  dengan nama penguji, dan ketiga set Bug Reporting (DECISIONS.md).
  _Delete everything and import fresh; the owner's four choices are in DECISIONS.md._
- **Perubahan / Change:** empat berkas siap impor dibuat di folder referensi pribadi di luar repo
  (Workbook Pengembangan, Skenario Semua Fase, Hasil UAT Fase 1, Masalah Bug Reporting; tiga yang
  terakhir berupa ZIP dengan gambarnya), beserta langkah hapus dan impor untuk Pemilik. Uji coba
  lokal dengan berkas itu mengimpor 20 Fitur, 903 skenario, 90 hasil, dan 82 masalah tanpa galat,
  tetapi Terapkan butuh sampai 131 detik. Karena itu Terapkan kini dilanjutkan di server setelah 20
  detik, dengan kemajuan di jendela impor, dan satu proyek menjalankan satu impor pada satu waktu
  (`apps/api/src/transfer/jobs.ts`, `waitForImport`). Impor ulang ZIP juga tidak lagi menggandakan
  gambar, dan gambar baru di baris skenario yang tidak berubah kini terpasang.
  _Four ready files were built outside the repo with the owner's steps; the dry run imported
  everything without errors but applying took up to 131 seconds, so applying now carries on on
  the server after 20 seconds, with progress, one import per project at a time._
- **Persetujuan / Approval:** rincian UX dan cara impor di latar belakang diserahkan ke developer
  dan dilaporkan; pilihan data dari Pemilik. Pemilik menghapus dan mengimpor sendiri di live
  setelah `./update.sh` v1.12.1.
  _UX and the background import were delegated and reported; the data choices are the owner's,
  who runs the reset on live after updating to v1.12.1._

## v1.12.2 - 2027-01-01

- **Permintaan / Request:** setelah `./update.sh` ke v1.12.1, Pemilik menekan Hapus Proyek untuk
  Karirhub: "Masa waktu hapus proyek munculnya ini [Terjadi kesalahan. Silakan coba lagi.]".
  Halaman publik menunjukkan proyeknya masih utuh (78 masalah, UAT Fase 1), jadi penghapusannya
  dibatalkan seluruhnya oleh database, bukan terpotong di tengah.
  _Deleting the live Karirhub project failed with the generic error; the public pages showed the
  project intact, so the database rolled the whole deletion back._
- **Perubahan / Change:** tes sementara yang mengisi satu proyek dengan setiap jenis baris
  memunculkan galat yang sama di database lokal: errno 1452 pada `DELETE FROM projects`, dari
  kelompok skenario (`test_suites`) yang terhubung ke Fitur. Kelompok seperti itu dibuat impor
  Excel versi awal, sumber data Karirhub di live, dan tidak ada di uji coba impor v1.12.1.
  `removeProject` kini menghapus anggota dan kartu meja, kelompok skenario, Fitur, dan Fase sebelum
  baris proyek. Tes tetap `project-delete.integration.test.ts` mengisi dua proyek, menghapus satu,
  lalu memeriksa setiap tabel yang punya `project_id`; dengan kode lama tes itu gagal dengan galat
  yang sama.
  _A test project holding every kind of row reproduced errno 1452 from scenario groups tied to a
  feature, which only the early Excel import made; the deletion now empties those tables before
  the project row, and the new test fails on the old code with the same error._
- **Persetujuan / Approval:** perbaikan kecil tanpa mengubah makna, dirilis langsung sebagai
  v1.12.2 dan dilaporkan, karena menghalangi reset Karirhub yang sudah disetujui.
  _A small fix that keeps the meaning, released directly and reported, since it blocked the
  approved Karirhub reset._
- **Catatan / Notes:** tanpa migrasi. Pemilik menjalankan `./update.sh` lagi, lalu melanjutkan
  dari Langkah 2 (Hapus Proyek); backup Langkah 1 yang sudah dibuat tetap berlaku.
  _No migration; the owner updates again and carries on from step 2._

## v1.13.0 - 2027-01-02

- **Permintaan / Request:** Pemilik mengunduh ekspor Karirhub dan menilai berkas siap impor yang
  pertama belum bersih: "COBA DIBERSIHIN DULU DATANYA SAMPE TUNTAS! GAK ADA DUPLICATE!". Dalam pesan
  berikutnya Pemilik meminta tiga hal lagi: folder proyek dirapikan ("BERANTAKAN BANGEEET"), sistem
  bulk untuk CRUD di semua daftar ("HARUSNYA KAN INI DI-IMPLEMENT DI SEMUA BULK INI"), dan aturan
  itu dimasukkan ke mind bank.
  _The owner found the first ready files not clean enough, then asked for a tidy project folder,
  bulk add, edit and delete on every list, and the rule in the mind bank._
- **Perubahan / Change:** berkas siap impor dibangun ulang tanpa kembar (20 Fitur, 903 skenario,
  90 hasil, 74 masalah) dan diuji impor dua kali di database lokal; folder ditata menjadi
  `Aplikasi/`, `Data Karirhub/`, dan `Arsip/`; mind bank v4.11.0 memuat aturan aksi massal
  (`skills/website/references/mutu.md` bagian 12). Di aplikasi: kotak centang dan bilah yang sama
  di setiap daftar, Ubah Sekaligus, Hapus Sekaligus dengan pratinjau akibat dari server
  (`dry_run`), dan Tambah Banyak Sekaligus dari tempelan Excel atau templat dengan pratinjau per
  baris (ADR 0032). Kata kerjanya sama dengan tombol satu per satu (Keluarkan, Buang, Hapus);
  perubahan yang memutus akses (menonaktifkan akun, mengarsipkan proyek, menonaktifkan kartu
  meja) ditanyakan dulu; akun Super Admin sendiri dilewati di Ubah Sekaligus. Ikut diperbaiki:
  daftar Laporan Publik diperbarui setelah masalah dihapus, dan Admin di mode demo tetap bisa
  membuka proyek setelah mengeluarkan dirinya. Tanpa migrasi.
  _The ready files were rebuilt without duplicates and imported twice locally; the folder was
  reorganised; the mind bank gained the bulk rule; the app gained checkboxes and one bar on every
  list, bulk edit, bulk delete with a server-side preview, and Add Many with a per-row preview.
  Verbs match the single buttons, changes that cut access ask first, and the Super Admin's own
  account is skipped; the public report list now refreshes after problem deletes, and demo
  admins keep a project open after removing themselves. No migration._
- **Persetujuan / Approval:** empat pilihan data dan susunan folder, lalu tiga pilihan aksi massal
  (bentuk, cara hapus, cara tambah), semuanya opsi yang disarankan dan tercatat di `DECISIONS.md`
  (2027-01-01). Rincian tampilan diserahkan ke developer dan dilaporkan.
  _Four data and folder choices, then three bulk choices, all the recommended options, recorded in
  DECISIONS.md; layout details were delegated and reported._

## v1.14.0 - 2027-01-02

- **Permintaan / Request:** setelah mengimpor ulang Karirhub, Pemilik mengirim empat tangkapan layar:
  halaman yang bisa digulir ke ruang kosong dengan menu kiri yang berhenti di tengah layar, dan
  jendela impor yang terpotong di bawah ("FIX IT dan harus SIMETRIS!"). Pemilik juga menyampaikan tiga
  hal dari sisi pengguna: cara memakai QR, isian Fase di formulir publik, dan hasil yang tidak sesuai
  yang harus masuk ke Bug Reporting.
  _After the Karirhub re-import the owner sent four screenshots (pages scrolling into empty space
  with the left menu stopping halfway, and import dialogs cut off at the bottom) and three questions
  from the users' side: how the QR cards work, the phase on the public form, and failed results going
  into Bug Reporting._
- **Perubahan / Change:** ruang kosong di bawah halaman berasal dari teks pembaca layar di dalam area
  gulir yang tidak diberi posisi; menu kiri kini selalu sampai bawah layar. Semua jendela memakai satu
  rangka (`DialogFrame`), dan jendela impor disusun ulang. Kartu meja tidak butuh login tetapi nama
  wajib, dan nama yang belum ada ditulis di tempat. Hasil Tidak Sesuai dan halaman yang error langsung
  masuk ke Bug Reporting, dengan pilihan "Sama dengan BUG-..." supaya tidak kembar. Formulir publik
  menanyakan Fitur yang dicentang Admin, bukan Fase. Panduan mendapat bagian "Cara Memakai QR dan
  Tautan" dan semua gambarnya diambil ulang. Sekitar 320 layar, jendela, dan menu diukur dengan skrip
  di tiga ukuran, lalu dilihat; yang tidak rata ikut dirapikan: tombol kepala halaman dua kolom di
  HP, kaki halaman selalu di dasar layar, dan tanggal yang belum berakhir ditulis dengan kata. Tes
  integrasi berjalan di empat database sekaligus. Tanpa migrasi.
  _Hidden screen-reader text in unpositioned scroll areas made pages too long; the left menu now
  always reaches the bottom. Every dialog shares one frame and the import dialog was rebuilt. Table
  cards need no sign-in but a name. Failed results and error pages become problems by themselves, with
  a "same as" choice against twins. The public form asks for ticked features, not the phase. The guide
  gained a QR section and new pictures. About 320 views were measured by script at three sizes and
  looked at, and what stood uneven was evened out (header buttons in two columns on phones, a footer
  at the bottom of short pages, open-ended dates in words). Integration tests use four databases side
  by side. No migration._
- **Persetujuan / Approval:** tiga pilihan lewat pratinjau layar, semuanya opsi yang disarankan, dan
  tercatat di `DECISIONS.md` (2027-01-02). Rincian tampilan diserahkan ke developer dan dilaporkan.
  _Three choices made from screen previews, all the recommended options, recorded in DECISIONS.md;
  layout details were delegated and reported._

## v1.15.0 - 2027-01-02

- **Permintaan / Request:** setelah v1.14.0 berjalan, Pemilik membuka Fase yang sudah diuji dan tidak
  menemukan satu pun foto bukti. Pemilik juga menunjukkan sheet progres timnya dan ingin tabel seperti
  itu di halaman depan publik untuk Fitur yang dicentang, lalu menambahkan bahwa setiap kolomnya harus
  punya sakelar nyala dan mati sendiri.
  _The owner found no evidence photo in a tested Fase, asked for a table like the team's sheet on the
  public front page, and then for an on/off switch on every column._
- **Perubahan / Change:** fotonya ternyata ada, tetapi hanya di balik setiap hasil uji: salinan lokal
  dari berkas impor yang sama memuat 125 foto pada 76 dari 90 hasil. Foto kini tampil di halaman Fase,
  folder Fitur, skenario, UAT, dan setiap daftar; Foto & Bukti bisa disaring menurut tempatnya; dan
  jendela impor menyebut di mana fotonya tampil. Progres Pengembangan publik menjadi satu tabel dengan
  warna baris seperti sheet, dan Atur Kolom memberi setiap kolom sakelarnya. Dilihat di 1536 x 776
  (juga di layar yang diperbesar 125%), 1920 x 1080, 1280, 1024, 820, 768, 375, 360, dan 320 px, dalam
  mode gelap, kontras tinggi, bahasa Inggris, dan huruf besar. Dari pemeriksaan huruf besar itu ikut
  dibetulkan bilah atas yang melebar di HP serta nama Fase dan Fitur yang terpotong di tengah kata. Dua
  gambar Panduan baru untuk foto dan satu untuk Atur Kolom. Tanpa migrasi.
  _The photos were there, only hidden behind each result. They now show on phases, folders, scenarios,
  UATs and lists, and the import dialog says where. The public progress is one table in the sheet's
  colours with a switch per column. Looked at on nine widths, dark, high contrast, English and large
  text; the last one also showed a top bar too wide for a phone and names broken inside a word, both
  fixed. No migration._
- **Persetujuan / Approval:** dua pilihan lewat pratinjau layar dan satu permintaan langsung, tercatat
  di `DECISIONS.md` (2027-01-02). Rincian tampilan diserahkan ke developer dan dilaporkan.
  _Two choices from screen previews and one direct request, recorded in DECISIONS.md; layout details
  were delegated and reported._

## v1.15.1 - 2027-01-02

- **Permintaan / Request:** tidak ada permintaan baru. Saat hasil v1.15.0 dilihat sekali lagi, langkah
  "Pindai kartu meja" di halaman depan publik ternyata belum memakai huruf judul.
  _No new request: a last look at v1.15.0 found a step on the public front page without title
  capitals._
- **Perubahan / Change:** judul, tombol, dan nama kolom dibaca langsung dari 31 halaman dalam dua bahasa,
  lalu setiap label yang berbeda dibetulkan. Pemeriksa labelnya diperketat, karena selama ini melewati
  kunci tertentu. Tanggal target yang pendek di tabel progres publik ditulis satu baris. Tanpa migrasi.
  _Headings, buttons and column names were read from 31 pages in two languages and every odd label was
  fixed; the label check no longer passes over certain keys. Short target dates keep to one line. No
  migration._
- **Persetujuan / Approval:** perbaikan kecil yang tidak mengubah makna; dikerjakan langsung dan
  dilaporkan (`AGENTS.md` bagian 2).
  _Small fixes that keep the meaning, done directly and reported._

## v1.15.2 - 2027-01-02

- **Permintaan / Request:** tidak ada permintaan baru. Pemeriksaan terakhir v1.15.1 menemukan kata yang
  terpotong di HP saat teksnya diperbesar, kode huruf seperti `&#8220;` di data hasil impor, dan satu
  pola yang tidak dikenal iPhone lama.
  _No new request: the last check of v1.15.1 found words cut off on a phone with larger text, character
  codes in imported texts, and a pattern old iPhones cannot read._
- **Perubahan / Change:** 58 halaman diperiksa di empat ukuran teks dan empat lebar HP (580 tampilan),
  lalu semua temuannya dibetulkan. Pembaca Excel kini menerjemahkan kode huruf, dan migrasi `0024`
  membersihkan yang sudah tersimpan; di salinan lokal data Karirhub itu 71 skenario dan 23 masalah.
  Situs dicoba di browser yang menirukan iPhone lama: sebelum perbaikan halamannya kosong, sesudahnya
  terbuka. Belum dicoba di iPhone lama sungguhan.
  _58 pages were walked at four text sizes and four phone widths and every finding was fixed. The Excel
  reader turns codes into their characters and migration 0024 cleans what was stored (71 scenarios and
  23 problems on a local copy). An imitated old iPhone showed empty pages before the fix and full pages
  after it; a real one has not been tried._
- **Persetujuan / Approval:** pembersihan data live disetujui Pemilik ("Ya, Bersihkan (Disarankan)",
  `DECISIONS.md` 2027-01-02). Perbaikan lainnya dikerjakan langsung dan dilaporkan.
  _The owner approved cleaning the live data; the other fixes were done directly and reported._
