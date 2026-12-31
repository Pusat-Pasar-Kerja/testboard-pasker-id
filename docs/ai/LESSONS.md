# Pelajaran / Lessons - TestBoard Pasker ID

Jebakan teknis yang ditemukan di proyek ini, beserta solusinya. Pelajaran bersama untuk semua
proyek ada di mind bank Pemilik (repo privat).
_Technical traps found here and their fixes; lessons shared by every project live in the owner's
private mind bank._

Format: **Masalah** - penyebab - solusi (versi, tanggal).

---

- **`/testboard` tanpa garis miring dialihkan ke http://** - firewall di depan server memegang https,
  jadi Apache mengira pengunjung datang lewat http - `.htaccess` mengalihkan sendiri ke https
  dengan `RewriteOptions AllowNoSlash` (v0.25.0, 2026-11-24).
  _The firewall terminates https, so Apache's own redirects went to http; the root .htaccess now
  redirects to https itself._
- **Apache lokal untuk menguji `.htaccess`** - XAMPP di `C:\xampp\apache` (2.4.58, sama dengan
  server) bisa dijalankan sebagai instance sementara di port lain dengan `httpd.conf` sendiri
  (v0.25.0).
  _A throwaway XAMPP Apache on another port tests .htaccess changes before shipping._
- **Git Bash mengubah `VITE_BASE_PATH=/testboard/` menjadi path Windows** - konversi path MSYS -
  abaikan hasil build lokal itu atau pakai `MSYS_NO_PATHCONV=1` (v0.25.0).
  _MSYS path conversion rewrites /testboard/ in env vars._
- **Vite menulis ulang `new URL(..., import.meta.url)` di tes** - pakai `fileURLToPath` + `path.join`
  untuk membaca berkas di tes (v0.25.0).
  _Vite rewrites new URL(..., import.meta.url) in tests; use plain paths._
- **Garis miring terbalik hilang di heredoc Bash** - tulis skrip dengan alat berkas lalu jalankan
  dengan node (berulang kali, 2026-11).
  _Backslashes vanish in Bash heredocs; write scripts as files._
- **`.gitignore` terlihat publik** - menulis `CLAUDE.md` di sana sudah jejak AI - pakai
  `.git/info/exclude` (v1.2.0, 2026-12-02).
  _.gitignore is public; list AI-only files in .git/info/exclude._
- **Migrasi yang dijaga dengan nilai teks berjalan dua kali** - collation `utf8mb4_general_ci` tidak
  membedakan huruf besar/kecil, jadi "TestBoard Pasker ID" = "TestBoard PASKER ID" - bandingkan
  persis dengan `BINARY` dan uji migrasinya dua kali (v1.2.0, 2026-12-02).
  _Case-insensitive collation made a guarded migration match its own result; compare with BINARY._
- **Menyimpan daftar dengan "hapus semua lalu isi ulang" membuang data milik baris** - nama meja
  dibuat ulang sehingga email dan penugasan fiturnya hilang - simpan perbedaannya saja: hapus yang
  hilang, tambah yang baru, biarkan yang tetap (v1.3.0, 2026-12-02).
  _Delete-and-reinsert loses what hangs off a row; save only the difference._
- **Efek di layout berjalan setelah efek halaman anak** - `scrollTo(0, 0)` di layout menimpa lompatan
  ke #bagian dari halaman - lewati bila alamat punya #bagian, dan hanya saat pathname berganti
  (v1.3.0, 2026-12-02).
  _Parent effects run after child effects; skip scroll-to-top for #hash and same-path changes._
- **`use('*')` di sub-app Hono berlaku untuk semua rute dengan awalan yang sama** - penjaga Super
  Admin di `/admin` sempat akan memblokir `/admin/projects` milik Admin - pasang penjaga di tiap
  rute (v1.4.0, 2026-12-02).
  _A sub-app's use('\*') applies to every route under the shared prefix; guard each route._
- **Foto tersimpan sudah dikompres ke format lain** (mis. WebP) dan log disimpan gzip - berkas di
  ZIP harus memakai ekstensi simpanan dan log dibuka dulu, seperti unduhan biasa (v1.4.0).
  _Stored photos are re-encoded and logs gzipped; name and unpack them like a download._

- **Tanggal WIB / WIB days (2026-12-02):** `isoDate()` dan `.slice(0, 10)` pada waktu UTC memberi
  hari yang salah untuk 00:00-06:59 WIB. Untuk hari acara pakai `formatWib(iso, false)`.
  _Slicing a UTC timestamp gives the wrong day before 07:00 WIB; use formatWib(iso, false)._
- **Bahasa profil / Profile language (2026-12-02):** setelah masuk, `RequireAuth` mengganti bahasa
  ke `preferred_locale` pengguna; tes halaman staf berbahasa Inggris perlu
  `updateProfile({ preferred_locale: 'en' })`, bukan hanya `locale: 'en'`.
  _Signed-in pages follow the profile language; set it in tests._
- **::details-content (2026-12-02):** transisi `block-size` + `content-visibility allow-discrete`
  di Chrome yang diuji kadang membuat isi akordeon tidak pernah tampil. Pakai animasi isi + tutup
  lewat JS (`closeDetails`).
  _The native details-content transition sometimes left accordion content hidden._
- **eslint-plugin-react-hooks 7 (2026-12-02):** `react-hooks/refs` melarang membaca/menulis ref saat
  render, dan parameter hook tidak boleh diubah. Untuk animasi keluar, pakai ref callback yang
  mengembalikan fungsi pembersih (React 19), yang dipanggil sebelum elemen dilepas.
  _Use a callback ref cleanup (React 19) instead of reading refs during render._
- **Callback ref harus stabil (2026-12-02):** ref callback baru di setiap render membuat React
  melepas dan memasang ulang ref, sehingga "animasi keluar" terpicu terus. Bungkus dengan
  `useCallback`.
  _An unstable callback ref re-runs its cleanup every render._
- **Hasil uji dijaga database (2026-12-02):** `test_executions.run_case_id` ON DELETE RESTRICT dan
  `uq_execution_attempt (run_case_id, attempt_number)`. Memindah hasil ke run lain: pindahkan
  run case utuh bila belum ada di tujuan, atau ubah run_case_id + nomor percobaan satu per satu.
  _Results are RESTRICT-protected and attempt numbers unique per run case._
- **Apache tanpa bentrok rute (2026-12-02):** kode pendek wajib punya angka, sehingga aturan
  `^[A-HJ-KM-NP-Z2-9]{4}$` (huruf besar) tidak pernah menangkap halaman seperti `/meja`.
  _Short codes always contain a digit, so they never collide with page names._
- **Heredoc dan backslash (2026-12-02, lagi):** template JS di dalam heredoc bash memakan
  backslash regex. Tulis skrip dengan alat Write ke berkas, lalu jalankan.
  _Write scripts with backslashes to a file first._
- **Aturan wajib di skema bersama ikut mengenai impor (2026-12-02):** skema "create" dipakai juga
  oleh impor Excel lama. Pisahkan skema dasar (`*RecordSchema`, untuk impor) dari skema dengan
  aturan baru (`*CreateSchema`, untuk formulir), supaya data lama tetap bisa masuk.
  _A new required rule in a shared create schema also hit imports; split record vs create schemas._
- **user-event menghormati atribut `accept` (2026-12-02):** `user.upload` membuang berkas yang
  tidak cocok `accept` sebelum onChange. Untuk menguji penolakan oleh server, pakai
  `userEvent.setup({ applyAccept: false })`.
  _user.upload filters by accept; use applyAccept: false to test the server's own refusal._
- **Urutan hapus dengan foreign key RESTRICT (2026-12-02):** `test_executions.run_case_id`,
  `test_run_cases.test_case_id`, `defect_execution_links.execution_id`, `fk_defects_cycle` dan
  link berkas ke `file_objects` semuanya RESTRICT. Hapus proyek harus menghapus anak lebih dulu
  (link, hasil, run case, masalah, link berkas, skenario, run), baru proyeknya.
  _Delete children before parents where foreign keys restrict; never rely on cascade order._
- **Heredoc bash yang sangat panjang (2026-12-02):** skrip node panjang lewat heredoc bisa gagal
  ("unexpected EOF"). Tulis skrip dan potongan kodenya ke berkas dengan alat Write, lalu jalankan.
  _Very long heredocs can fail; write the script to a file first._
- **Gambar Panduan dari build demo (2026-12-30):** Chrome menolak alamat live yang dialihkan ke
  server http lokal (`ERR_BLOCKED_BY_CLIENT`). Skrip `guide-screenshots.mjs` menjawab setiap
  permintaan ke alamat live dari build demo lewat CDP `Fetch` dan menolak alamat lain, jadi tidak
  ada jaringan dan tautan di gambar tetap terbaca seperti aslinya.
  _Chrome blocks a live address mapped to a local http server; answer requests through CDP Fetch._
- **`scrollIntoView` ikut `scroll-behavior: smooth` (2026-12-30):** posisi yang diukur sesudahnya
  bisa masih bergerak. Di skrip, gulir dengan `behavior: 'instant'`.
  _Smooth scrolling moves the page after the call; scroll instantly before measuring._
- **`text-wrap: balance` bisa memisahkan frasa (2026-12-30):** "Selamat / Datang, Meja 1". Seluruh
  aplikasi memakai `text-wrap: pretty`, yang hanya mencegah satu kata sendirian di baris terakhir.
  _Balance can split a phrase; pretty only prevents a lone last word._
- **Dua anak flex yang sama-sama menyusut (2026-12-30):** nama dan tombol akun sama-sama terlipat di
  layar 1280. Pakai container query (`@container` + `@4xl:flex-row`) dan `shrink-0` untuk tombol.
  _Two shrinking flex children both wrap; stack them with a container query._
- **Bahasa halaman setelah masuk (2026-12-30):** bahasa profil mengalahkan `locale` di
  `renderRoute`. Tes bahasa Inggris untuk halaman yang butuh login juga memanggil
  `updateProfile({ preferred_locale: 'en' })`.
  _After sign-in the profile language wins; set it in English tests._
- **Tes Panduan (2026-12-30):** halaman Panduan punya `<header>` sendiri, jadi peran "banner" ada
  dua; tunggu tautan, bukan banner. `userEvent.setup()` memasang clipboard tiruan; baca dengan
  `navigator.clipboard.readText()`.
  _Two banners on the guide page; user-event installs a clipboard stub._
- **Versi di server dev (2026-12-30):** `__APP_VERSION__` dibaca saat server Vite mulai, jadi
  sesudah `npm run version:set` kaki halaman di server yang sedang jalan masih versi lama. Mulai
  ulang servernya; skrip gambar selalu membuat build baru.
  _A running Vite server keeps the old version; restart it after version:set._
- **`npx` di folder workspace (2026-12-30):** npm menjalankannya dari akar repo, jadi path relatif
  dari `apps/web` tidak ditemukan. Pakai path dari akar (`apps/web/src/...`).
  _npx in a workspace folder runs from the root; give paths from the root._
- **Label Inggris yang panjang lolos tanpa Title Case (2026-12-30):** `isLabelText` hanya menganggap
  label sampai enam kata, padahal terjemahan Inggris sering lebih panjang ("I am a participant: sign
  in with a table card"). `labels.test.ts` kini juga memeriksa terjemahan Inggris dari setiap label
  Indonesia, berapa pun panjangnya.
  _Long English labels escaped the six-word limit; the test now checks every translation of a label._
- **Pilihan "induk" tanpa contoh layar disalahpahami (2026-12-31):** v1.10.0 membuat workbook
  menjadi tabel induk tersendiri, padahal Pemilik memaksudkan Fitur yang sudah ada di Fase. Sebelum
  membuat tabel baru, tanyakan dengan kata Pemilik sendiri apakah benda itu sama dengan yang sudah
  ada, dan beri pratinjau layar untuk setiap pilihan.
  _A "parent" option without a screen preview was misread; ask in the owner's words whether the
  thing is one that already exists, with a preview for every option._
- **Benda yang menjadi induk mengubah setiap jalur hapus (2026-12-31):** `dev_items.module_id`
  (migrasi 0023) memakai `ON DELETE CASCADE`, sedangkan jalur lama Hapus Fitur di Fase (ADR 0028)
  menghapus Fitur bersama folder Fase terakhirnya, sehingga baris progres akan ikut hilang. Keluar
  dari Fase kini dipisahkan dari Hapus Fitur, yang hanya ada di Pengembangan dengan syarat tanpa
  skenario dan tanpa Fase. Setiap jalur hapus diuji dengan data turunannya: baris progres, masalah,
  dan skenario arsip.
  _Once a row becomes a parent, every delete path must be revisited; test each with its dependent
  rows._
- **Formulir di dalam dialog lain (2026-12-31):** event `submit` React menembus portal mengikuti
  pohon komponen, jadi menyimpan formulir anak ikut menjalankan `onSubmit` formulir induk.
  `FormDialog` menghentikan rambatannya (`stopPropagation`), dan dialog bergantian alih-alih
  bertumpuk.
  _React submit events bubble through portals; FormDialog stops propagation and dialogs swap
  instead of stacking._
- **Usulan dari nama lembar (2026-12-31):** CSV dan JSON tidak punya nama lembar, dan lembar Excel
  bawaan bernama "Sheet1"; usulan Fitur dari nama itu menghasilkan Fitur palsu. Nama lembar hanya
  dipakai untuk lembar Excel yang dinamai sendiri.
  _CSV, JSON and "Sheet1" have no meaningful sheet name; suggest from real sheet names only._
- **Kunci nama di SQL dan di kode (2026-12-31):** migrasi 0023 mengelompokkan dengan
  `LOWER(TRIM(REGEXP_REPLACE(title, '[[:space:]]+', ' ')))`, sedangkan `featureNameKey` juga
  menormalkan NFKC. Hasilnya sama untuk workbook Karirhub (diperiksa dengan skrip), tetapi bisa
  berbeda untuk huruf khusus. SQL migrasi diuji dengan menjalankannya dua kali di database tes
  (`development.integration.test.ts`).
  _The migration's SQL key lacks NFKC; same result for the Karirhub workbook, tested by running the
  migration SQL twice._
- **Skrip gambar Panduan (2026-12-31):** tautan baris di tabel Pengembangan adalah ID baris, bukan
  nama Fitur, jadi langkah `follow` mencari ID (`DEMO-DEV-008`). Bagian yang isinya di bawah
  judul memakai `scrollTo: 'top'` supaya isinya ikut terlihat.
  _Table links are row IDs, so follow the ID; scrollTo: 'top' keeps a section's content in the
  picture._
- **Berkas buatan skrip yang dibaca ulang oleh skrip itu sendiri (2026-12-31):** skrip gambar
  Panduan menulis nama satu kata tanpa kutip, seperti Prettier, tetapi membacanya kembali hanya bila
  berkutip; pengambilan ulang sebagian membuang tujuh gambar dari `shots.gen.ts` dan pemeriksa tipe
  gagal. Pola bacanya kini menerima kedua bentuk. Setelah mengambil ulang sebagian gambar, periksa
  `git diff` berkas itu.
  _The picture script wrote one-word names unquoted but read back only quoted ones, so a partial
  retake dropped seven entries; it now reads both, and git diff shows such losses._
- **Nama dari berkas asli terbawa ke tes (2026-12-31):** saat bekerja dengan workbook asli, dua nama
  Fiturnya sempat tertulis di tes dan komentar. Sebelum commit, cari nama dari berkas asli dengan
  `git grep` dan ganti dengan nama contoh.
  _Names from the real workbook slipped into tests; grep for them before committing._
- **Panduan yang dibuka langsung berakhir di "Halaman Tidak Ditemukan" (v1.12.0, 2026-12-31):**
  folder gambar `public/panduan/` bernama sama dengan halaman `/panduan`. Untuk folder tanpa garis
  miring di akhir, `mod_rewrite` di `.htaccess` build melewatkan permintaannya, lalu `mod_dir`
  mengalihkan ke alamat dalam (`/testboard/apps/web/dist/panduan/`, lewat http). Lewat menu tidak
  terlihat, karena React Router berpindah tanpa memuat ulang. Kini `DirectorySlash Off` dan
  `RewriteOptions AllowNoSlash` ada di `apps/web/public/.htaccess`, dan uji `smoke` membuka Panduan
  langsung. Jangan menamai folder build seperti halaman, dan uji setiap halaman publik dengan
  memuatnya langsung, bukan hanya lewat menu.
  _A build folder named like a page let Apache's slash redirect send visitors to the inner path;
  the build's .htaccess now turns that redirect off and lets mod_rewrite see such requests. Test
  public pages by loading them directly, not only through the menu._
