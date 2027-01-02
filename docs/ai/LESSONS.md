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
- **Skrip gambar Panduan (2026-12-31, diperbarui v1.12.1):** sejak v1.12.1 tautan baris di tabel
  Pengembangan adalah nama Fitur, jadi langkah `follow` mencari nama itu (`Autentikasi`), bukan ID
  baris. Bagian yang isinya di bawah judul memakai `scrollTo: 'top'` supaya isinya ikut terlihat.
  _Since v1.12.1 the table link is the Fitur name, so follow the name; scrollTo: 'top' keeps a
  section's content in the picture._
- **Tautan baris di kolom yang bisa kosong (v1.12.1, 2026-12-31):** tabel Semua Fitur menautkan
  kolom pertama, yaitu ID baris progres. Fitur yang belum punya baris progres menampilkan "–" di
  sana, jadi tidak ada yang bisa diklik; di live, semua Fitur masih begitu. Tautan kini memakai
  kolom yang selalu terisi (`linkColumn`), dan klik di bagian lain baris juga membukanya, kecuali
  pada tombol, sakelar, dan kotak centangnya sendiri. Tes memeriksa setiap baris punya tautan
  berteks.
  _A row link on a column that can be empty ("–") leaves nothing to click; link an always-filled
  column (linkColumn) and open the row on a click anywhere but its own controls; a test checks
  that every row has a link with text._
- **Klik di dialog ikut sampai ke baris tabel (v1.12.1, 2026-12-31):** React meneruskan klik dari
  portal ke induknya di pohon React, bukan di DOM. Klik di dialog yang dibuka dari sebuah baris
  ikut sampai ke `onClick` baris itu dan membuka halaman Fitur. Baris kini hanya bereaksi bila
  target klik memang ada di dalam barisnya (`currentTarget.contains(target)`), dan tesnya gagal
  bila pemeriksaan itu dihapus.
  _React bubbles clicks from a portal to its React parent, so a click in a dialog opened from a row
  reached the row's onClick; the row now acts only when the target is inside it in the DOM._
- **Terapkan impor melewati batas waktu server di depan (v1.12.1, 2026-12-31):** Terapkan berjalan
  dalam satu permintaan, dan setiap gambar dioptimalkan (WebP lossless, PNG atau mozjpeg,
  thumbnail) lalu diperiksa. Dengan berkas asli, Terapkan butuh 45 sampai 131 detik di laptop.
  Server di depan Apache biasanya berhenti menunggu setelah 60 detik sementara Node tetap bekerja,
  jadi pengguna melihat galat padahal datanya masuk, dan mengulang bisa mencatat gambar dua kali.
  Kini Terapkan yang belum selesai dalam 20 detik menjawab 202 dengan job yang ditanyakan browser.
  Ukur permintaan terberat dengan data sebesar aslinya sebelum rilis, dan jaga setiap permintaan
  jauh di bawah 60 detik.
  _One request optimised and checked every picture, taking up to 131 s with the real files, while
  the proxy stops waiting at about 60 s; the user saw an error although the data went in. A slow
  apply now answers 202 with a job the browser asks for. Time the heaviest request with real-size
  data before a release._
- **Pratinjau "Diperbarui" yang tidak memperbarui apa pun (v1.12.1, 2027-01-01):** baris yang
  tidak berubah tetapi menyebut berkas dijadikan UPDATE oleh `checkFiles`. Baris masalah membawa
  id itemnya, jadi setiap impor ulang menyimpan gambar ZIP sebagai berkas baru lagi. Baris skenario
  tidak membawa id, jadi `applyScenario` berhenti tanpa memasang gambar barunya. Kini setiap baris
  yang menyangkut item lama membawa id dan daftar berkasnya (`markAttached`), dan berkas ZIP
  dibandingkan lewat SHA-256. Uji impor ulang dengan ZIP yang sama dan dengan satu gambar baru.
  _A row that only names files became UPDATE: problem rows stored the same ZIP pictures again on
  every re-import, scenario rows had no id and dropped new pictures. Rows now carry the item id
  and its files, compared by SHA-256; test re-imports with the same ZIP and with one new picture._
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
- **Pengalihan 301 tetap tersimpan di browser (v1.12.1, 2026-12-31):** setelah server diperbaiki,
  browser yang dulu mendapat 301 dari `/testboard/panduan` tetap dialihkan ke alamat dalam, karena
  browser menyimpan 301 sampai cache-nya dibersihkan. `curl` tidak menunjukkannya. Di browser itu,
  `fetch(alamat, { redirect: 'manual' })` memberi `opaqueredirect`, sedangkan dengan
  `cache: 'no-store'` memberi 200. Perbaikan di server tidak sampai ke browser tersebut, jadi
  aplikasinya memulihkan sendiri (`lib/old-address.ts`: `history.replaceState`, lalu
  `fetch(alamat, { cache: 'reload' })`). Periksa perbaikan pengalihan juga di browser yang pernah
  terkena, bukan hanya dengan `curl`.
  _Browsers keep a 301 until their cache is cleared, so a server fix does not reach them; recover in
  the app, and check redirect fixes in an affected browser, not only with curl._
- **Kaskade yang mengosongkan kolom saat induknya sedang dihapus (v1.12.2, 2027-01-01):**
  `DELETE FROM projects` menghapus Fitur lewat kaskade, lalu ON DELETE SET NULL mengosongkan
  `test_suites.module_id`. InnoDB memasukkan ulang entri indeks `(project_id, module_id)`,
  memeriksa `fk_suites_project` terhadap baris proyek yang sudah ditandai terhapus, lalu menolak
  seluruh penghapusan dengan errno 1452 ("Cannot add or update a child row"). Tes penghapusan
  lolos karena datanya tidak punya baris seperti itu; data live dari impor lama punya. Hapus tabel
  anak satu per satu sebelum baris induknya, dan uji penghapusan dengan proyek yang berisi setiap
  jenis baris, termasuk baris buatan fitur lama.
  _A cascade from a row being deleted ran ON DELETE SET NULL on a child, re-inserted its composite
  index entry and failed the check against the half-deleted parent (errno 1452). Empty child tables
  before the parent row, and test deletes with a project that holds every kind of row, old
  features included._
- **Folder repo dipindah (2027-01-01):** di Windows, npm membuat tautan workspace
  `node_modules/@testboard/{api,shared,web}` sebagai junction ke alamat lengkap, dan
  `.local-db/data/my.ini` menyimpan alamat lengkap folder data. Setelah folder repo dipindah,
  keduanya masih menunjuk ke alamat lama. Buat ulang junction-nya (`npm install`, atau
  `mklink /J` per paket), lalu jalankan `npm run db:start` dan satu tes integrasi sebelum bekerja
  lagi. Sejak v1.14.0 `scripts/local-db.mjs` memberi `--datadir` sendiri, jadi `my.ini` tidak perlu
  diubah.
  _npm workspace links on Windows are junctions to absolute paths, and my.ini holds the data
  folder's absolute path; after moving the repo, recreate the junctions, start the database and run
  one integration test. Since v1.14.0 the script passes --datadir, so my.ini can stay as it is._
- **Dua pratinjau hapus bersamaan di mode demo (v1.13.0, 2027-01-01):** React StrictMode
  menjalankan efek dua kali, jadi dua pratinjau (`dry_run`) berjalan bersamaan. Setiap pratinjau
  menyimpan salinan data, menunggu `setTimeout`, lalu mengembalikan salinannya, sehingga yang satu
  mengembalikan data di tengah pekerjaan yang lain dan item terbaca "tidak ditemukan". Selama aksi
  massal berjalan, jeda demo kini selesai sebagai microtask, jadi satu aksi massal beserta
  pengembaliannya tidak bisa disela (`mock-bulk.test.ts` menjalankan dua pratinjau bersamaan).
  _StrictMode ran two dry runs at once and each restored its snapshot in the middle of the other;
  while a bulk action runs the demo delay resolves as a microtask, so nothing can interleave._
- **Pratinjau hapus di mode demo mengganti objeknya (v1.13.0):** pratinjau (`dry_run`) di demo
  menyimpan salinan data dengan `structuredClone`, lalu memasang salinan itu kembali. Sesudah
  dialog Hapus Sekaligus dibuka, objek yang dipegang tes sebelumnya sudah bukan objek di data demo.
  Tes mencari itemnya lagi (misalnya `feature('Lamaran')`) setiap kali memeriksa, tidak memakai
  variabel lama.
  _A demo dry run puts cloned data back in place, so objects a test held before the dialog are
  stale; look items up again after it._
- **Bilah lengket tersembunyi di balik header (v1.13.0):** header situs lengket di `top-0`
  setinggi 4,25rem, jadi bilah dengan `sticky top-2` tergeser ke bawah header saat halaman
  digulir. Bilah aksi massal kini `sm:top-20`, tepat di bawah header.
  _A sticky bar at top-2 slid under the sticky site header; top-20 clears it._
- **jsdom tidak punya `File.arrayBuffer()` maupun `Blob.stream()` (v1.13.0):** pembaca berkas
  Tambah Sekaligus memakai keduanya. Tes memasang `arrayBuffer` lewat `FileReader`, dan pembaca
  ZIP membuat `ReadableStream` sendiri dari byte-nya untuk `DecompressionStream`; TypeScript
  meminta `ReadableStream<BufferSource>`, bukan `ReadableStream<Uint8Array>`.
  _jsdom lacks both; the test adds arrayBuffer through FileReader and the reader builds its own
  ReadableStream, typed ReadableStream<BufferSource>._
- **Sel kosong tidak ditulis di xlsx buatan sendiri (v1.13.0):** `buildXlsx` melewati sel kosong,
  jadi baris yang dibaca ulang berakhir di sel terakhir yang berisi. Pembaca menganggap sel yang
  tidak ada sebagai kosong.
  _buildXlsx omits empty cells, so a row read back ends at its last filled cell._
- **Panel Browser memotong tampilan 375 px (v1.13.0):** bila panelnya lebih sempit dari 375 px,
  gambar layarnya hanya menampilkan sebagian lebar, padahal halamannya tidak bisa digeser
  (`scrollWidth` 375). Untuk memeriksa tiga ukuran, pakai browser tanpa layar dengan
  `Emulation.setDeviceMetricsOverride`, seperti `scripts/guide-screenshots.mjs`.
  _A Browser pane narrower than 375 px shows part of the width in its screenshots; check the three
  sizes with a headless browser instead._
- **Akses proyek di mode demo harus sama dengan server (v1.13.0):** `project()` di demo dulu
  hanya menerima anggota, padahal server juga menerima Admin dan Super Admin. Di Keluarkan
  Sekaligus, Super Admin yang ikut memilih akunnya sendiri keluar lebih dulu, lalu anggota
  berikutnya dilewati dengan alasan "tidak ditemukan". Aturan akses demo kini memakai
  `managesAll()` seperti daftar proyeknya. Aksi massal yang mengubah akses pemanggilnya sendiri
  di tengah jalan perlu tes sendiri.
  _The demo project lookup accepted members only, unlike the server; a Super Admin removing
  themselves first made the next members "not found". It now uses managesAll() as the project
  list does; bulk runs that change the caller's own access need their own test._
- **Python di Windows menulis CRLF (v1.13.0):** `Path.write_text()` dan `open(..., "w")`
  mengubah `\n` menjadi `\r\n`, jadi berkas yang disunting dengan skrip gagal di
  `prettier --check`. Tulis dengan `newline="\n"` atau sebagai byte, lalu jalankan
  `npx prettier --check .` sebelum `npm run check`.
  _Python on Windows writes CRLF in text mode; write with newline="\n" or as bytes, then run
  prettier --check._
- **Vitest ikut menjalankan tes di `dist` (v1.13.0):** Vitest di proyek ini (v5) tidak lagi
  melewati folder `dist` secara bawaan, dan build `packages/shared` dulu ikut mengompilasi
  `src/*.test.ts`. Setelah `npm run build`, tes paket bersama berjalan dua kali (113 tes, padahal
  82). `tsconfig.build.json` kini mengecualikan `src/**/*.test.ts`; periksa dengan
  `npx vitest list --filesOnly`.
  _Vitest v5 here also runs test files in dist, and the shared build compiled its tests, so they
  ran twice after a build; the build config now leaves the tests out._
- **Halaman bisa digulir ke ruang kosong (v1.14.0, 2027-01-02):** teks `sr-only` memakai
  `position: absolute`. Bila area gulirnya (`overflow-auto`) tidak diberi posisi, teks itu dihitung
  terhadap halaman, bukan areanya, sehingga teks di dasar daftar yang panjang ikut memanjangkan
  halaman walaupun tidak terlihat. `styles.css` kini memberi `position: relative` untuk semua area
  gulir. Cara mengukurnya: bandingkan `document.documentElement.scrollHeight` dengan dasar kaki
  halaman.
  _sr-only text is absolutely positioned, so inside an unpositioned scroll area it stretches the whole
  page. Every scroll area is now relative; compare the document height with the end of the footer to
  catch it._
- **Jendela perlu satu rangka dengan batas tinggi (v1.14.0):** jendela yang tingginya mengikuti isi
  terpotong di layar laptop begitu pratinjaunya panjang, dan tombolnya hilang di bawah. `DialogFrame`
  membatasi tinggi, menahan judul dan tombol, dan hanya menggulir isinya. Daftar di dalam jendela
  tidak diberi area gulir sendiri (`in-data-dialog-body:max-h-none`), karena dua area gulir
  bertumpuk membingungkan di HP.
  _A dialog as tall as its content loses its buttons on a laptop. One frame caps the height, pins the
  title and the buttons and scrolls only the body; lists inside it have no scroll area of their own._
- **`space-y-*` ikut menggeser elemen `fixed` (v1.14.0):** kelas itu memberi margin bawah pada setiap
  anak, termasuk bilah yang `fixed` di dasar layar, sehingga bilah di halaman UAT melayang 16 px lebih
  tinggi daripada di halaman lain. Elemen `fixed` diberi `mb-0` sendiri.
  _space-y puts a bottom margin on fixed children too, lifting a bar pinned to the bottom; give the
  fixed element mb-0._
- **Pemberitahuan di dasar layar HP menutupi tombol (v1.14.0):** jendela di HP menempel di bawah, jadi
  pemberitahuan di tempat yang sama menutupi Simpan dan Batal. Di HP pemberitahuan kini tampil di
  bawah kepala halaman.
  _On a phone, notices at the bottom covered the dialog's buttons; they now show below the header._
- **Dua `span` tanpa spasi tidak bisa pindah baris (v1.14.0):** JSX membuang baris baru di antara dua
  elemen, jadi kode dan jumlah saling menindih di layar sempit. Pakai `flex flex-wrap` dengan `gap`,
  atau tulis spasinya.
  _JSX drops the line break between two inline elements, so they cannot wrap; use flex-wrap with a gap
  or write the space._
- **Pesan zod yang terakhir menimpa yang pertama (v1.14.0):** kode yang kosong memberi dua masalah
  sekaligus (`too_small`, lalu pola hurufnya). Formulir memakai pesan pertama per isian (`??=`),
  supaya isian kosong tertulis "Wajib diisi".
  _An empty code fails both the length and the pattern; keep the first issue per field so it reads
  "required"._
- **Gambar yang diambil bersamaan butuh konteks browser sendiri (v1.14.0):** tab di satu konteks
  berbagi `localStorage`, sehingga bahasa dan nama peserta dari satu gambar terbawa ke gambar lain.
  `guide-screenshots.mjs` memakai `Target.createBrowserContext` untuk setiap gambar; 48 gambar selesai
  dalam sekitar satu menit.
  _Tabs of one context share localStorage; every picture gets a browser context of its own, and all 48
  take about a minute._
- **Tes integrasi bersamaan (v1.14.0):** setiap pekerja Vitest memakai databasenya sendiri
  (`VITEST_POOL_ID`, `testboard_test` sampai `testboard_test_4`), jadi 32 berkas tes berjalan dalam
  sekitar 25 detik. Tes yang menyebut nama database harus memakai `TEST_DATABASE`, bukan nama tetap.
  _Each Vitest worker has a database of its own; a test that names the database must use
  TEST_DATABASE._
- **Daftar yang kosong di data demo menyembunyikan celah (v1.14.0):** kartu peninjauan laporan publik
  tidak menampilkan Fitur dan halaman yang ditulis pelapor, walaupun server menyimpannya dan semua
  tes lulus. Celahnya baru terlihat setelah satu laporan dikirim di mode demo. Setiap daftar yang
  kosong di demo diisi dulu lewat formulirnya sendiri, lalu dilihat.
  _A list the demo leaves empty hides gaps: the review card did not show what the public had written,
  though the server kept it and every test passed. Fill such a list through its own form, then look._
- **Tabel yang terpotong di laptop (v1.14.0):** `overflow-x-auto` di layar lebar tidak memberi tanda
  apa pun, jadi kolom terakhir hilang tanpa ada yang sadar. Saat mengukur layar, `scrollWidth` setiap
  area gulir mendatar dibandingkan dengan `clientWidth`, dan dua kolom kartu memakai lebar halaman
  (`@container`), bukan lebar layar.
  _A table cut at the side of a laptop gives no hint: compare scrollWidth with clientWidth on every
  sideways scroll area, and split into two columns by the width of the page, not the screen._
- **Tombol yang berkelompok di HP (v1.14.0):** `flex-wrap` dengan lebar alami membuat baris tombol
  bergerigi di 375 px. Kelompok tombol memakai kelas `even-buttons` (`styles.css`): dua kolom sama
  lebar, dan tombol yang tersisa memenuhi barisnya. Anaknya harus tombolnya langsung, jadi komponen
  yang mengembalikan beberapa tombol memakai fragment, bukan `div`.
  _Wrapping buttons at their natural width leaves ragged rows on a phone. Put even-buttons on the
  group; its children must be the buttons themselves, so components return fragments._
- **Tanggal tanpa akhir (v1.14.0):** "9 Nov 2026 – …" terbaca seperti teks yang terpotong. Semua
  rentang tanggal lewat `formatPeriod()`.
  _A dash followed by dots reads as cut-off text; every period goes through formatPeriod()._
- **Nama contoh terlalu pendek (v1.14.0):** dengan "Bu Sri" semuanya muat, sedangkan alamat e-mail
  yang panjang masuk ke bawah isian di sebelahnya. Sebelum rilis, halaman dilihat juga dengan salinan
  demo yang namanya panjang: plugin Vite kecil di luar repo mengganti nama di `mocks/seed.ts` saat
  build. Tombol tambahan yang hanya muncul di sebagian baris ditaruh di dekat namanya, supaya kolom
  tombol setiap baris tetap lurus.
  _Short sample names hide overflow: also look at a copy of the demo with long names, made by a small
  Vite plugin outside the repo. A button only some rows have belongs beside the name, so the button
  columns stay straight._
- **Foto satu halaman penuh tidak punya bilah gulir (v1.14.0):** peramban menata ulang halaman
  15 px lebih lebar daripada di layar, jadi dua tombol yang berdampingan di foto ternyata bertumpuk di
  laptop. Ukur barisnya di dalam halaman, jangan hanya dari fotonya.
  _A full-page picture is laid out without the scrollbar, 15 px wider than the real screen: measure
  the row in the page, not in the picture._
- **Titik di antara dua keterangan (v1.14.0):** `' · '` biasa bisa pindah ke awal baris berikutnya.
  Pakai `DOT` (`lib/format.ts`); teks terjemahan mendapatkannya otomatis (`keep-dots`). Nama untuk
  pembaca layar ikut memuat spasi tak terputus itu, jadi tes yang mencari nama harus memakai `DOT`.
  _A plain dot can start the next line: use DOT; translated texts get it by themselves. Accessible
  names carry its non-breaking space, so tests that look for a name use DOT as well._
- **Kata di tombol dipakai skrip Panduan (v1.14.0):** `guide-screenshots.mjs` mencari tombol dari
  tulisannya. Label yang diganti di aplikasi ikut diganti di skrip itu.
  _The guide script finds buttons by their words, so a changed label changes there too._
- **Aturan hasil dan masalah di satu tempat (v1.14.0):** "hasil mana yang menjadi masalah" dipakai API,
  web, dan mode demo. Tulis di `isProblemResult()` (`packages/shared/src/run-workflow.ts`),
  jangan membandingkan status di tempat lain.
  _Which results become problems is decided once, in isProblemResult()._

- **Datanya ada, tetapi orang tidak melihatnya (v1.15.0):** impor melaporkan 125 foto tersimpan,
  sedangkan halaman Fase tidak memberi tanda apa pun, jadi Pemilik menyimpulkan fotonya tidak masuk.
  Sebelum menyebut sebuah impor selesai, buka halaman yang akan dibuka Pemilik (Fase, Fitur, skenario)
  dengan salinan data yang sama, bukan hanya mencocokkan jumlahnya.
  _Counts that match are not enough: open the pages the owner will open, on a copy of the same data._
- **Garis halus di antara sel berwarna (v1.15.0):** di layar 125% lebar kolom tabel menjadi pecahan,
  sehingga warna di belakang tabel terlihat sebagai garis tipis di antara dua sel. Tutup dengan
  bayangan 1 px ke kanan berwarna sama (`ROW_SEAM` di `components/public/row-colours.ts`). Garisnya
  hanya terlihat di foto dengan skala 1,25, tidak di skala 1.
  _At 125% coloured table cells show hairlines between them; a 1 px shadow in the same colour covers
  them. Only a picture at scale 1.25 shows it._
- **Warna bayangan Tailwind 4 tidak diwariskan (v1.15.0):** `shadow-<warna>` di baris tidak mengubah
  bayangan selnya, karena `--tw-shadow-color` tidak diturunkan. Warna dan bayangannya ditulis di elemen
  yang sama.
  _Tailwind 4's shadow colour is not inherited: put the colour and the shadow on the same element._
- **Skrip menekan tombol yang belum aktif (v1.15.0):** tombol yang menunggu data menerima `click()`
  tanpa melakukan apa pun, dan skrip menunggu jendela yang tidak pernah terbuka. `guide-screenshots.mjs`
  kini melewati tombol `disabled` dan mencoba lagi.
  _A disabled button swallows a scripted click; skip it and try again._
- **Jumlah di samping tautan bukan bagian dari namanya (v1.15.0):** di kartu folder, "9 foto" ditulis di
  luar tautan. Tes mencari tautannya dengan nama Fitur, lalu memeriksa tulisan kartunya.
  _A count beside a link is not in its accessible name: find the link, then check the card's text._
- **Membandingkan build dengan live (v1.15.0):** lewati `.htaccess`. Berkas itu memang tidak boleh
  dibuka dari luar, jadi firewall menolak permintaannya dan mencatatnya.
  _When comparing a build with the live site, skip .htaccess: the firewall refuses and logs it._
- **Huruf besar tidak dikenal media query (v1.15.0):** Ukuran Teks mengubah ukuran huruf di `html`,
  sedangkan `1rem` di media query selalu 16 px, jadi `sm:` tidak tahu hurufnya membesar. Container query
  (`@container`, `@3xs:`) memakai rem yang sebenarnya; pakai itu untuk kartu. Untuk bilah atas ada
  varian `large-text:`, karena `@container` di kepala halaman bisa memindahkan jendela `fixed` di
  dalamnya. Periksa dengan setelan aslinya (`tb.a11y` di localStorage, `size: 4`) di 360 px, dan ukur
  kata yang patah dengan `Range.getClientRects()`: satu kata yang punya dua baris berarti terpotong.
  _Media queries never see large text, since their rem is always 16 px; container queries do. Use them
  for cards, and large-text: for the top bar. Check with the real setting at 360 px, and find broken
  words with Range.getClientRects()._
- **Pengecualian di pemeriksa menyembunyikan kesalahan (v1.15.1):** pemeriksa label melewati kunci
  bernama `scan`, `intro`, `invalid`, atau yang berakhiran `_other`, sehingga "Pindai kartu meja" tetap
  tampil di halaman depan. Pengecualian ditulis sesempit mungkin (alamat kunci yang lengkap), dan sesekali
  baca judul, tombol, dan nama kolom langsung dari layar, lalu cocokkan dengan `titleCase()`.
  _Exceptions by key name hid wrong labels. Keep them as narrow as a full path, and now and then read the
  headings, buttons and columns from the screen itself and compare them with titleCase()._
- **Teks besar diperiksa di beberapa lebar sekaligus (v1.15.2):** kartu Fase rapi di 360 px dan 390 px,
  tetapi kata "Fase" patah tepat di 375 px pada 112,5% dan di 412 px pada 125%, karena di situlah
  susunannya berganti. Periksa keempat ukuran teks di 360, 375, 390, dan 412 px. Selain kata yang patah,
  cari teks yang keluar dari kotaknya, teks yang masuk ke ruang tepi kotaknya, kolom yang melewati tepi
  halaman, dan tombol yang bertindihan. Batas susunan dihitung dari kata terpanjang yang diukur
  ("Pengembangan" 104 px pada huruf 14 px), bukan dikira-kira. Daftar halamannya diambil dari router.
  _Large text breaks where a layout switches, at widths in between: walk every text size at 360, 375,
  390 and 412 px, look for spilled and cramped text, fields past the margin and overlapping buttons, and
  derive each threshold from the measured longest word. Take the list of pages from the router._
- **Kata yang menempel tanpa spasi (v1.15.2):** di JSX, `{nama}` yang diikuti `<span className="ml-2">`
  di baris berikutnya tidak menghasilkan spasi. Browser menganggapnya satu kata, lalu memotongnya di
  tengah. Tulis `{nama}{' '}` sebelum keterangan atau label kecil yang mengikuti teks.
  _In JSX an expression and a span on the next line have no space between them, so the browser treats
  both as one word and breaks it in the middle. Add {' '}._
- **Excel menulis huruf sebagai nomor (v1.15.2):** openpyxl menyimpan tanda kutip lengkung sebagai
  `&#8220;`, dan fast-xml-parser baru menerjemahkannya bila `htmlEntities: true`. Excel dan Google Sheets
  menulis hurufnya langsung, jadi tes dengan berkas dari keduanya tetap lolos. Sesudah mencoba impor,
  cari `&#` dan `_x000D_` di teks yang tersimpan, dan uji pembacanya dengan berkas dari program lain.
  _openpyxl writes curly quotes as numeric references, which fast-xml-parser only decodes with
  htmlEntities. Files saved by Excel never show it: after a trial import, search the stored texts for
  such codes and test the reader with files from other programs._
- **Satu pola bisa mengosongkan seluruh situs (v1.15.2):** lookbehind di sebuah konstanta di
  `packages/shared` ikut ke berkas utama, dan browser yang tidak mengenalnya berhenti sebelum
  menggambar apa pun. Browser baru di laptop tidak menunjukkannya. Tirukan browser lama dengan `RegExp`
  yang menolak pola itu, lalu buka hasil `npm run build`, bukan server dev.
  _A lookbehind in a shared constant ended up in the entry file, and a browser that cannot read it stops
  before drawing anything. Imitate an old browser with a RegExp that refuses the pattern and open the
  production build._
