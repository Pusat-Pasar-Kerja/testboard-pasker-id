# Keputusan / Decisions - TestBoard Pasker ID

Keputusan yang sudah diambil, alasannya, dan siapa yang memutuskan. Keputusan lama yang lebih
rinci ada di `docs/adr/`.
_Decisions taken, why, and who decided; older detailed ones are in docs/adr/._

Format: **Tanggal - Keputusan** · alasan · pemutus. / **Date - Decision** · reason · decided by.

---

## Arah / Direction

- **2026-11-24 - Proyek tersusun seperti Google Drive: Fase › Fitur › Skenario, lalu UAT dan Bug
  Reporting (ADR 0019, 0020).** · Tim lapangan lebih paham folder daripada istilah Jira · Pemilik.
  _Drive-like project tree._
- **2026-11-24 - Semua keputusan UX diserahkan ke developer, dengan prinsip pengguna di atas
  segalanya.** · pengguna di atas segalanya, supaya mudah · Pemilik.
  _UX decisions handed to the developer, users first._
- **2026-12-02 - UAT dipakai untuk acara; skenario, bukti, dan Fase bisa dikerjakan tanpa UAT.** ·
  Admin perlu mencatat hasil kapan saja · Pemilik.
  _UAT is for events; scenarios, evidence and phases work without one._
- **2026-12-02 - Hasil dan bukti tanpa UAT dicatat langsung di halaman skenario; satu tempat data, jadi
  halaman skenario menunjukkan hasil terakhir dan pengisinya dari UAT maupun bukan.** · Pemilik.
  _Results and evidence recorded on the scenario page; one store for all results._
- **2026-12-02 - Export-import di semua fitur: Excel (.xlsx) untuk data, ZIP untuk foto bukti; impor
  menambah dan memperbarui yang kodenya sama, selalu dengan pratinjau; plus "Unduh semua" (ZIP) per
  proyek.** · Pemilik.
  _Export/import everywhere: Excel + ZIP, update by code with a preview, plus a full download._
- **2026-12-02 - Acara UAT mendapat pratinjau dan QR per UAT, Berita Acara UAT (penanda tangan diisi
  Admin per UAT), dan daftar hadir peserta.** Sertifikat tidak. · Pemilik.
  _Per-UAT preview and QR, a sign-off report, an attendance list; no certificates._

## Akun dan Data / Accounts and Data

- **2026-12-02 - "Reported By": satu nama wajib, terisi otomatis (nama akun; di Mode Mudah pilih nama
  anggota), ditambah email. Orang yang masuk dengan akun tidak mengisi lagi. Peserta meja mengetik
  email sekali per orang (terisi bila Admin sudah mencatatnya), lalu dipakai untuk semua hasil dan
  fotonya.** · Pemilik.
  _Reported By: a required name plus e-mail; signed-in people are filled from their account; table
  members type their e-mail once._
- **2026-12-02 - Akun pengguna ikut export-import, hanya oleh Super Admin, tanpa kata sandi; akun hasil
  impor mendapat tautan aktivasi.** · UU PDP · Pemilik.
  _Accounts export/import: Super Admin only, no passwords._
- **2026-12-02 - Tidak memakai 2FA untuk saat ini.** · Pemilik tidak memilihnya.
  _No 2FA for now._

- **2026-12-02 - Berkas unduhan Admin memuat email utuh, dengan catatan "berisi data pribadi".** ·
  Pemilik (putaran v1.4.0).
  _Admin downloads carry full e-mails, marked as personal data._
- **2026-12-02 - Impor hasil uji: dipilih saat impor, bawaan "Tanpa UAT", bisa "UAT baru". Excel
  memuat kolom link ke setiap foto di TestBoard (terbuka bagi anggota proyek yang masuk), dan link
  itu dipakai ulang saat diimpor.** · Pemilik.
  _Result imports: chosen at import, default without a UAT; photo links in the sheet, reused on
  import._
- **2026-12-02 - Impor UAT: peserta, kelompok/nomor meja, dan fitur yang ditugaskan; ditambah atau
  diperbarui setelah pratinjau.** · Pemilik.
  _UAT import: participants, groups and assigned features, with a preview._
- **2026-12-02 - Alat Super Admin untuk menghapus data pribadi seseorang atas permintaannya (hak
  hapus UU 27/2022 Pasal 8), masuk v1.4.0, tercatat di log aktivitas.** · Pemilik.
  _A Super Admin tool to erase a person's personal data on request, in v1.4.0._

## Bahasa dan Tampilan / Language and Look

- **2026-12-02 - Nama resmi "TestBoard Pasker ID" di semua teks; logo tetap "oleh PASKER ID"; nama
  situs di server diganti lewat migrasi yang dijaga.** · Pemilik.
  _Official name "TestBoard Pasker ID"; the logo keeps "oleh PASKER ID"._
- **2026-12-02 - Ikut standar mind bank: Title Case/PUEBI untuk label, menu aksesibilitas lengkap,
  kebijakan privasi dengan centang persetujuan.** · Pemilik.
  _Title Case/PUEBI labels, the full accessibility menu, a privacy policy with consent._
- **2026-11-24 - Satu kepala halaman satu baris dan satu kaki halaman ramping di semua halaman;
  ikon Aksesibilitas = simbol akses universal, bukan kursi roda; bahasa ID/EN di dalam
  Aksesibilitas.** · Pemilik.
  _One-row header, slim footer, universal access icon, language inside Accessibility._

## Cara Kerja / Way of Working

- **2026-12-02 - Semua terasa disusun manusia: tanpa jejak AI di commit, kontributor, README,
  CHANGELOG, dan website (mind bank v2.0.0); komentar kode tanpa kutipan percakapan.** · Pemilik.
  Bagian "berkas AI hanya lokal" diganti keputusan 2026-12-30 di bawah.
  _Everything feels made by people; the "AI files stay local" part was replaced on 2026-12-30._
- **2026-12-30 - Mind bank v4.6.0 dipasang: `AGENTS.md` dan `docs/ai/` masuk repo, `CLAUDE.md`
  tetap lokal lewat `.git/info/exclude`, salinan standar lama (`docs/standards/`) dilepas, dan
  aturan yang relevan ditulis ringkas di `AGENTS.md` bagian 10. README tidak menautkannya;
  `CONTRIBUTING.md` menunjuk ke serah terima.** · Aturan mind bank untuk repo publik, supaya
  developer berikutnya, dengan atau tanpa AI, bisa melanjutkan · Pemilik.
  _Mind bank v4.6.0: AGENTS.md and docs/ai in git, CLAUDE.md local, the standards not copied._
- **2026-12-30 - Satu rilis untuk satu putaran pengembangan; versi tidak dipecah-pecah.** ·
  "kurangi banyaknya version" · Pemilik.
  _One release per development round; fewer versions._
- **2026-11-21 - Pekerjaan yang selesai dan CI hijau langsung masuk `main` tanpa bertanya.** ·
  Pemilik.
  _Finished work with green CI goes to main without asking._
- **2026-11-24 - Versi 1.0.0 ditetapkan Pemilik; sejak itu patch untuk perbaikan, minor untuk fitur,
  major untuk perubahan yang tidak cocok dengan versi sebelumnya (ADR 0001).** · Pemilik.
  _Version 1.0.0 set by the owner._

## Label, Aksesibilitas, Animasi / Labels, Accessibility, Motion (2026-12-02, v1.6.0)

- **Label disimpan sudah Title Case/PUEBI** dan diperiksa tes, bukan diubah saat tampil, supaya
  nama dari data (UAT, fitur, orang) tidak pernah ikut diubah. Pesan, petunjuk, teks hitungan, dan
  potongan kalimat tetap sentence case. Diputuskan oleh developer (UX diserahkan Pemilik).
  _Labels are stored title-cased and tested, never transformed at render, so data names stay as
  written._
- **Filter warna:** asli, abu-abu, lembut, tajam (tanpa simulasi buta warna). **Bacakan** memakai
  suara perangkat, tanpa layanan luar.
  _Colour filters: original, grey, soft, strong; read-aloud uses the device's voice only._

## Hapus UAT dan Tautan Pendek / Deleting a UAT and Short Links (2026-12-02, v1.7.0)

- **Hapus UAT** (pilihan Pemilik): UAT dihapus permanen; hasil ujinya **dipindah ke "Tanpa UAT"**
  di skenarionya, masalah yang dilaporkan tetap ada. Boleh dilakukan **Admin & Super Admin**.
  _The UAT goes; its results move to "Tanpa UAT"; bugs stay. Admins and Super Admins may delete._
- **Tautan pendek untuk semua yang dibagikan** (pilihan Pemilik): `…/testboard/K7QM`, 4 karakter,
  selalu ada angka, tanpa I/L/O/0/1, huruf kecil diterima; tautan rahasia (aktivasi/reset) 10
  karakter; alamat dasar bisa diganti Super Admin di Pengaturan; tautan lama tetap berlaku.
  Pemilik meminta semua tautan yang dibagikan memakai versi pendek, sependek mungkin.
  _Every shared link short: 4 characters with a digit; secret links 10; base address settable._

## Bukti Wajib / Required Evidence (2026-12-02, v1.8.0)

- Pemilik meminta "Laporkan Masalah" bisa melampirkan foto atau berkas, karena berkas itu bagian
  dari bukti, dan wajib di semua fitur.
- **Wajib minimal 1 foto/berkas** (pilihan Pemilik): semua laporan masalah (publik, meja/Mode
  Mudah, formulir tim) **dan** setiap hasil uji "Tidak Sesuai". Data lama dan impor Excel tidak
  terkena. _At least one photo or file for every problem report and every "Not as expected"
  result; old data and imports are exempt._
- **Jenis file publik & meja**: foto + dokumen (JPG/PNG/WebP, PDF, Word, Excel), tanpa video.
  _Public and table uploads: photos and documents, no video._

## Ubah dan Hapus untuk Semua Hal / Edit and Delete Everything (2026-12-02, v1.9.0)

- Pemilik: "semua hal ... wajib ada CRUD-nya ... harusnya ada di tiap detail-nya"; keputusan rinci
  diserahkan kepada developer ("sesuaikan dengan UX yang paling benar, lalu report").
- Diputuskan developer (ADR 0028): Ubah/Hapus di halaman item; bukti uji tidak pernah hilang
  (skenario yang sudah diuji diarsipkan, isi Fase dipindah dulu, laporan UAT tidak berubah, akun
  yang sudah bekerja tetap tercatat namanya); hasil uji hanya bisa dihapus Admin, tidak diubah di
  tempat; proyek dihapus Super Admin dengan mengetik ulang kodenya; Fitur keluar dari Pengaturan.
  _Developer's decisions, delegated by the owner; evidence is never lost._

## Pengembangan dan Panduan / Development and Guide (2026-12-30, v1.10.0)

- **Workbook "Update Progress Pengembangan Ekosistem Aplikasi Karirhub" menjadi bagian
  Pengembangan.** Tiap baris (ID `KH-DEV-…`) adalah induk dari satu atau beberapa Fitur di Fase mana
  pun; label Phase-nya hanya keterangan · Pemilik (pilihan "Induk Fitur"). **Diganti pada hari yang
  sama (v1.11.0, di bawah):** setiap baris adalah progres milik satu Fitur.
  _Each workbook row heads one or more features in any phase; its phase is only a label. Replaced
  the same day (v1.11.0, below): each row is the progress of one feature._
- **QA % dan UAT % dihitung dari hasil uji Fitur yang terhubung; Progres dan Dev % diisi manual.**
  Baris tanpa Fitur terhubung memakai angka yang diisi · Pemilik.
  _QA and UAT percentages come from the linked features' results; progress and Dev % are typed._
- **Nama bagian "Pengembangan" dipilih developer** (Pemilik: "namanya bebas"); tampil di menu kiri
  proyek di atas Fase, dengan submenu per Phase (Fase 1, Fase 2, Fase 3) yang bisa dibuka seperti
  folder · Pemilik (pilihan "Per Phase").
  _Named by the developer; in the left menu above Fase, grouped by the workbook's phase._
- **Data diimpor Admin dari workbook** (impor ulang memperbarui baris dengan ID yang sama), lalu
  ditambah, diubah, dan dihapus di TestBoard, dan bisa diunduh lagi sebagai Excel dengan kolom yang
  sama. Admin proyek yang mengubah; semua anggota proyek bisa melihat · Pemilik.
  _The admin imports the workbook, then edits in TestBoard; every member can view._
- **Panduan yang detail dengan tangkapan layar dan bahasa sehari-hari, serah terima yang bisa dipakai
  developer dengan atau tanpa AI, dan Panduan memakai AI untuk pengguna yang sudah login.** Ketiganya
  juga menjadi standar mind bank · Pemilik.
  _A detailed guide with screenshots in everyday words, a handover for any developer, and an AI
  guide for signed-in users; all three also become mind bank standards._
- **Panduan AI untuk pengguna biasa:** memakai aplikasi AI chat untuk menulis skenario lalu
  diimpor, merapikan laporan masalah, dan merangkum hasil UAT, dengan contoh perintah siap salin dan
  larangan memasukkan data pribadi. Aturan mind bank disesuaikan: AI tidak tampil sebagai pembuat
  website, tetapi panduan memakai AI untuk pengguna yang sudah login boleh · Pemilik.
  _An AI guide for regular users; AI still never appears as the website's maker._

### Rincian dari Developer / Developer Details (2026-12-30, v1.10.0, dilaporkan ke Pemilik)

Keputusan UX diserahkan Pemilik ke developer (2026-11-24) dan dilaporkan setelah rilis.
_UX details were delegated to the developer (2026-11-24) and are reported after the release._

- **Dasar QA % dan UAT %:** QA dari hasil Tanpa UAT, UAT dari hasil di UAT; yang dihitung hasil
  terakhir setiap skenario Fitur terkait (Sesuai dibagi semua skenario). Selama belum ada skenario
  yang dicoba, angka dari tim yang dipakai; halaman memberi tanda Otomatis atau Diisi Tim.
  _QA from results without a UAT, UAT from UAT results, latest result per scenario; typed numbers
  until something was tried, marked Otomatis or Diisi Tim._
- **Impor workbook:** kolom yang tidak ada di berkas tidak diubah; sel kosong di kolom yang ada
  mengosongkan isinya; tautan Fitur hanya berubah bila sel Fitur Terkait berisi kode; impor tidak
  pernah menghapus baris.
  _Missing columns keep values, empty cells clear them, feature links change only when given, and
  imports never delete rows._
- **Gambar Panduan** diletakkan tepat di bawah langkah yang dijelaskannya, dalam bahasa pembaca, dan
  bisa dibuka besar di tab baru.
  _Guide pictures sit under the step they show, in the reader's language, and open large in a new
  tab._
- **Memakai AI** hanya untuk akun sendiri (tidak untuk sesi kartu meja). Contoh perintah disusun dari
  definisi kolom impor, meminta CSV di dalam blok kode, dan skenario berstatus Draf supaya diperiksa
  dulu sebelum masuk UAT. Perintah workbook meminta isi lama disalin apa adanya, karena sel kosong
  menghapus isi saat diimpor.
  _Own accounts only; prompts built from the import columns, CSV in a code block, scenarios as Draf;
  the workbook prompt copies unchanged cells because an empty cell clears on import._
- **Kata awam di formulir masalah:** Langkah untuk Mengulang, Yang Seharusnya Terjadi, Yang Terjadi
  (sebelumnya istilah teknis).
  _Everyday words in the problem form instead of technical terms._
- **Mode Mudah:** "Berperan sebagai: …"; masa berlaku kartu meja ditulis sebagai kalimat tanpa
  detik; kartu meja yang dicetak tidak mengulang nomor meja bila namanya sudah "Meja 1".
  _Easy mode wording; the validity is a sentence without seconds; the printed card does not repeat
  the table number._
- **Teks:** tidak ada kata yang sendirian di baris terakhir (`text-wrap: pretty` untuk seluruh
  aplikasi). "Balance" untuk judul tidak dipakai karena bisa memisahkan frasa ("Selamat / Datang").
  _No lone word on a last line, app-wide; "balance" is not used because it can split a phrase._
- **Baris akun** di halaman Pengguna turun ke bawah nama bila ruangnya sempit, supaya tombolnya
  tidak terpecah.
  _Account rows stack when narrow so the buttons stay together._
- **Nomor versi** diubah dengan `npm run version:set -- X.Y.Z`.
  _Version numbers change through one script._
- **Label bahasa Inggris mengikuti versi Indonesianya:** bila teks Indonesia adalah label, terjemahan
  Inggrisnya juga Title Case berapa pun panjangnya (melengkapi ADR 0025; diperiksa
  `labels.test.ts`).
  _A translation of a label stays a label in Title Case, however long (checked by labels.test.ts)._
- **Tombol besar yang terlipat:** tombol dan tautan bertinggi minimum (`min-h-12` ke atas) diberi
  padding atas-bawah, sehingga label dua baris di HP tidak menempel ke tepi. Tingginya tidak
  berubah bila labelnya satu baris. Di halaman publik UAT, kedua tombol penuh lebar di HP.
  _Large buttons get vertical padding so a wrapped label keeps its space; single-line height is unchanged._
- **Mind bank v4.7.0 dalam rilis yang sama:** `AGENTS.md` mengikuti templat v4.7.0 (Panduan bergambar
  dan "Memakai AI" di bagian 3, satu commit dan satu tag per putaran di bagian 8), dan `HANDOFF.md`
  dibuka dengan Mulai Cepat untuk developer tanpa AI.
  _AGENTS.md follows the v4.7.0 template, and HANDOFF.md opens with a quick start for developers
  without AI._

## Pengembangan Memakai Fitur yang Sama / Development Uses the Same Features (2026-12-30, v1.11.0)

Pemilik meluruskan v1.10.0 setelah live: "MODUL ITU ya sama yang ada di dalam fase.. fitur".
Pertanyaan v1.10.0 hanya menawarkan pilihan "induk" dan tanpa contoh layar, jadi salah pahamnya tidak
terlihat sebelum dibangun. Putaran ini ditanyakan ulang dengan pratinjau untuk setiap pilihan.
_The owner corrected v1.10.0 once it was live: a workbook "module" is the very feature inside a
phase. The v1.10.0 question offered only "parent" choices and no preview; this round was asked
again with a preview for every option._

- **Susunan: Pengembangan › Fase › UAT › Bug Reporting.** Pengembangan adalah induk pertama dan
  berisi semua Fitur proyek, termasuk Fitur yang sudah ada sebelumnya. Fase adalah induk kedua: satu
  Fitur boleh ada di beberapa Fase, tetapi hanya Fitur yang sudah tercatat di Pengembangan yang bisa
  ditambahkan ke Fase. Bug Reporting bisa berdiri sendiri atau dilaporkan dari UAT · Pemilik.
  _Development is the first parent and lists every feature, old ones included; phases are the
  second; a feature joins a phase only from Development; bug reports stand alone or come from a UAT._
- **Satu baris workbook adalah progres milik satu Fitur, yaitu Fitur yang sama dengan yang ada di
  Fase.** Aplikasi memakai satu nama di semua tempat, Fitur; kata "Modul" hanya tersisa sebagai judul
  kolom Excel "Modul/Fitur" · Pemilik (pilihan "Seperti Ini" dan "Fitur").
  _A workbook row is the progress of one feature, the same one inside a phase; the app says Fitur
  everywhere._
- **Menu kiri:** Pengembangan › Semua Fitur dan folder per Phase (Fase 1, Fase 2, Fase 3) berisi nama
  Fitur. Nama Fitur membuka halaman Fitur yang sama seperti dari Fase, dengan kotak Progres
  Pengembangan di atas skenarionya · Pemilik.
  _The left menu lists features per workbook phase; a name opens the same feature page as from a
  phase, with a progress box above its scenarios._
- **Nama kembar di workbook** (dua nama di workbook Karirhub, masing-masing dengan
  dua ID): satu Fitur dengan dua baris progres, yang terbaru di atas. Tabel dan unduhan Excel tetap 22
  baris dengan ID yang sama · Pemilik.
  _Repeated names are one feature with two progress rows, newest first; the table and download keep
  22 rows._
- **Impor workbook:** kolom Modul/Fitur dicocokkan dengan nama Fitur (huruf besar-kecil dan spasi
  tidak dibedakan), pratinjau menunjukkan hasilnya sebelum disimpan, dan ID KH-DEV diingat untuk
  impor berikutnya. Baris yang tidak menemukan Fitur menjadi Fitur baru di Belum Masuk Fase; kolom
  Phase tetap hanya label · Pemilik.
  _Rows match features by name, with a preview; unmatched rows become new features in "Belum Masuk
  Fase"; the phase column stays a label._
- **Data v1.10.0 di live dipindahkan otomatis** oleh migration 0023 dengan aturan yang sama seperti
  impor. Tidak ada data yang dihapus · Pemilik.
  _Migration 0023 moves the v1.10.0 rows onto features with the import's rules; nothing is deleted._
- **Impor skenario atau masalah yang menyebut Fitur yang belum tercatat ditahan.** Pratinjau menyebut
  Fiturnya dan memberi tombol Catat di Pengembangan; sesudah dicatat, impor dilanjutkan. Salah ketik
  tidak menjadi Fitur baru · Pemilik.
  _Imports that name an unrecorded feature hold those rows until it is recorded in Development._
- **Beranda publik punya bagian Progres Pengembangan sebelum Ringkasan Semua UAT.** Setiap Fitur punya
  saklar Tampilkan di Publik, awalnya mati, dengan tombol untuk menyalakan semuanya. Yang tampil:
  nama, Fase (kolom Phase), Tahap, dan Target Selesai, tanpa persen. Product Owner, Prioritas, dan
  Tindak Lanjut tidak pernah tampil · Pemilik.
  _A public Development section before the UAT summary; a per-feature switch, off at first, with a
  switch-all button; name, phase, stage and target only, never the owner, priority or notes._
  _Bentuk dan kolomnya diganti keputusan 2027-01-02 di bawah (ADR 0035); Tindak Lanjut tetap tidak
  pernah tampil. / Shape and columns replaced on 2027-01-02, see below._
- **Ruang kerja punya tombol Lihat Halaman Publik** di bagian bawah menu kiri · Pemilik.
  _A "view the public page" button at the bottom of the left menu._

### Rincian dari Developer / Developer Details (2026-12-31, v1.11.0, dilaporkan ke Pemilik)

Keputusan UX diserahkan Pemilik ke developer (2026-11-24) dan dilaporkan setelah rilis. Rancangan
lengkapnya ada di ADR 0030.
_UX details were delegated to the developer (2026-11-24) and are reported after the release; the
full design is ADR 0030._

- **Keluar dari Fase tidak menghapus Fitur.** Di halaman Fase, tombol Hapus Fitur menjadi Keluarkan
  dari Fase: skenario yang belum pernah dicoba dihapus, yang sudah dicoba diarsipkan, dan Fitur tetap
  tercatat di Pengembangan bersama masalahnya. Riwayat mencatatnya sebagai perubahan dengan
  keterangan Fase asalnya.
  _Leaving a phase never deletes the feature: untried scenarios go, tried ones are archived, the
  feature stays in Development with its problems; the log records the phase it left._
- **Hapus Fitur hanya ada di Pengembangan,** dan hanya bila Fitur tidak punya skenario dan tidak ada
  di Fase mana pun. Baris progresnya ikut terhapus, sedangkan masalahnya dipindahkan ke Fitur lain
  atau dibiarkan tanpa Fitur (pilihan di dialog). Skenario arsip yang pernah dicoba menghalangi
  penghapusan, supaya bukti uji tidak hilang.
  _Deleting a feature lives only in Development and needs no scenarios and no phase; its rows go,
  its problems move to another feature or none; archived tried scenarios block it._
- **Nama dan kode Fitur tidak boleh kembar** dalam satu proyek (huruf besar-kecil dan spasi tidak
  dibedakan), baik saat menambah, mengubah, maupun mengimpor. Formulir menyebut Fitur yang sudah
  memakainya, misalnya "Nama ini sudah dipakai Fitur AUTH."
  _No two features share a name or code (case and spaces ignored) when adding, editing or
  importing; the form names the feature that has it._
- **Baris workbook yang cocok mempertahankan nama Fitur;** pratinjau memberi tanda bila tulisan di
  workbook berbeda. Kolom Kode Fitur pada unduhan memindahkan baris ke Fitur lain bila diubah.
  _Matched rows keep the feature's name and the preview marks a different spelling; the download's
  Kode Fitur column moves a row when changed._
- **Baris terbaru** ditentukan dari Tanggal Update, lalu waktu terakhir diubah, lalu ID. Fitur tanpa
  baris atau tanpa Phase ada di kelompok Tanpa Fase di menu.
  _The newest row is by update date, then last edit, then ID; features without a row or phase sit
  in "Tanpa Fase"._
- **Saklar Tampilkan di Publik** mati untuk Fitur yang belum punya baris progres, karena belum ada
  tahap yang bisa ditampilkan. Bagian publik selalu menyebut nama proyek, dan kartunya menulis "dari
  N Fitur".
  _The public switch is off for a feature with no row yet; the public section names the project and
  its tiles say "of N features"._
- **Tautan Fitur:** Admin dan QA Lead dibawa ke halaman Fitur di Fase terbarunya; Pengguna membuka
  halaman Fitur Pengembangan yang hanya bisa dibaca.
  _A feature link opens its newest phase for leads and a read-only page for users._
- **Dialog Masukkan Fitur** menghitung pilihan pada tombolnya ("Masukkan 1 Fitur") dan menyebut ID
  baris hanya bila berbeda dari kode Fiturnya. Tombol Catat Fitur Baru membuka formulir di tempat
  dialog itu, bukan di atasnya, dan Fitur baru langsung tercentang. Dialog lain juga bergantian,
  tidak bertumpuk.
  _The add dialog counts the ticked features, shows a row ID only when it differs from the code,
  and swaps to the record form instead of stacking; dialogs never stack._
- **Formulir Tambah Fitur** menyusun Nama dan Kode ke bawah seperti Ubah Fitur, dengan pesan sendiri
  untuk kode yang tidak sah. Galat 409 tanpa rincian kolom tampil sebagai peringatan umum.
  _The add form stacks name and code like the edit form, with its own message for an invalid code;
  a 409 without field details shows as a general alert._
- **Impor yang ditahan:** Fitur yang ditahan muncul di dialog Catat dengan nama dari lembar
  berkasnya. Usulan Fitur dari nama lembar hanya dipakai untuk lembar Excel bernama asli, bukan CSV,
  JSON, atau "Sheet1".
  _Held features open the record form with their sheet's name; a sheet-name suggestion is used only
  for a real named Excel sheet, never CSV, JSON or "Sheet1"._
- **Kartu Pengembangan di HP:** angka Progres, QA, dan UAT selalu menempati satu baris sendiri,
  sehingga lencana Tampil di Publik berada di tempat yang sama pada setiap kartu.
  _On phones the percentages take a line of their own, so the public badge sits in the same place
  on every card._
- **Panduan** mendapat langkah Bila Impor Ditahan Dulu, dan langkah terbit menyebut tombol Lihat
  Halaman Publik. Gambar Beranda publik memperlihatkan daftar Fitur per Fase.
  _The guide gains a step for held imports and mentions the public-page button; the public picture
  shows the features per phase._

## Fase di Dalam Pengembangan / Phases Inside Development (2026-12-31, v1.12.0)

Pemilik bertanya kenapa Semua Fitur belum memuat semua Fitur, lalu mengusulkan "sekalian yang fase
itu jadi sub-section di bawah 'Pengembangan'" dan meminta pilihannya ditanyakan. Setiap pilihan
ditanyakan dengan pratinjau menu.
_The owner asked why All Features did not list every feature yet and suggested making the phases a
sub-section of Development; every choice was asked with a preview of the menu._

- **Menu kiri: Fase di dalam Pengembangan** (pilihan "Fase di Dalam Pengembangan (Disarankan)").
  Satu kelompok Pengembangan berisi Semua Fitur, lalu Semua Fase dan folder setiap Fase, termasuk
  Belum Masuk Fase, sesuai urutan Pengembangan › Fase › UAT › Bug Reporting. Folder dari kolom
  Phase di Excel hilang dari menu; kolom itu tetap ada di tabel Semua Fitur sebagai saringan ·
  Pemilik.
  _One Development group holds All Features, then All Phases and every phase folder, in the order
  Development › Phase › UAT › Bug Reporting; the folders from the workbook's Phase column leave the
  menu, and the column stays as a filter of the table._
- **Semua Fitur di live baru berisi 4 Fitur** karena workbook belum pernah diimpor di live (jawaban
  "Belum Pernah"). Kodenya sudah memuat setiap Fitur proyek. Pemilik mengimpor workbook sendiri
  lewat Unduh / Impor; berkas Excel asli tidak pernah masuk repo.
  _Live lists only 4 features because the workbook was never imported there; the code already lists
  every feature. The owner imports it in the app; the real Excel never enters the repo._
- **Impor di live: ganti nama dulu, baru impor** (pilihan "Ya, Sama Semua (Disarankan)" dan "Nama
  Workbook (Disarankan)"). Keempat Fitur Fase 1 di live adalah modul yang sama dengan empat baris
  Fase 1 di workbook, tetapi namanya terpotong di 31 huruf, batas nama sheet Excel, sehingga impor
  biasa membuat 4 Fitur kembar. Pemilik mengganti nama keempatnya persis seperti kolom Modul/Fitur
  lewat Ubah Fitur (Kode Fitur tetap), lalu mengimpor. Tanpa perubahan kode atau migrasi · Pemilik.
  _Import on live: rename first. The 4 live Fase 1 features are the workbook's 4 Fase 1 modules, but
  their names were cut at 31 characters, the Excel sheet-name limit, so a plain import would make 4
  duplicates. The owner renames them exactly as the Module/Feature column through Edit Feature
  (codes kept), then imports; no code change or migration._
- **Satu rilis** (pilihan "Gabung dengan Menu"): perbaikan Panduan yang dibuka langsung ikut v1.12.0
  bersama menu ini, jadi cukup satu kali `./update.sh` · Pemilik.
  _The guide fix ships with the menu in v1.12.0, so one update.sh is enough._
- **Mind bank:** pelajaran Apache tentang folder build yang bernama sama dengan halaman ikut
  dicatat (pilihan "Tambahkan (Disarankan)") · Pemilik.
  _The Apache lesson about a build folder named like a page went into the mind bank._

### Rincian dari Developer / Developer Details (2026-12-31, v1.12.0, dilaporkan ke Pemilik)

- **Tanda + di barisnya masing-masing:** Tambah Fitur di samping Semua Fitur dan Fase Baru di
  samping Semua Fase. Judul Pengembangan tidak punya tanda +.
  _Each overview row has its own + sign; the group title has none._
- **Pengguna** hanya melihat Semua Fitur. Semua Fase dan foldernya tetap hanya untuk Admin dan QA
  Lead, seperti sebelumnya.
  _Users see only All Features; the phases stay with Admin and QA Lead, as before._
- **Saringan kolom Phase di Excel bernama Fase Pengembangan**, sama dengan formulir dan riwayat,
  supaya tidak tertukar dengan Semua Fase di menu. Saringannya memakai pilihan Semua seperti
  saringan lain, dan baris tanpa Phase ada di Belum Diisi. Judul kolom tabel tetap Fase yang
  pendek: judul yang lebih panjang mendorong tabel melewati layar laptop 1536 px (diukur).
  _The filter of the workbook's Phase is called Development Phase, like the form and the history,
  so it is not mixed up with All Phases in the menu; it starts with All, and rows without a Phase
  are under Not Set. The table header stays the short Phase, since a longer one pushed the table
  past the 1536 px laptop screen (measured)._
- **Jejak halaman** Semua Fitur dan halaman Fitur tidak lagi memuat langkah Phase, karena Phase
  hanya saringan, bukan folder.
  _The breadcrumbs no longer carry a Phase step, since a Phase is a filter, not a folder._
- **Panduan, tur, dan bantuan** menyebut letak baru (Panel Kiri › Pengembangan › Semua Fase), dan
  semua gambar Panduan diambil ulang.
  _The guide, tour and help name the new place, and every guide picture was retaken._

## Pemulihan Alamat Panduan Lama / Recovering the Old Guide Address (2026-12-31, v1.12.1)

Saat memeriksa v1.12.0 di live, browser yang pernah membuka Panduan langsung ketika masih rusak
ternyata masih dialihkan ke alamat dalam, karena browser menyimpan pengalihan 301 dari Apache.
_While checking v1.12.0 live, a browser that had opened the guide while it was broken still went
to the inner path, because browsers keep Apache's 301._

- **Rilis kecil v1.12.1** (pilihan "Rilis Kecil v1.12.1 (Disarankan)"): aplikasi memulihkan alamat
  lama itu sendiri, jadi tidak ada yang perlu membersihkan cache browser. Baris AGENTS.md yang
  tertinggal di v1.12.0 ikut masuk · Pemilik.
  _A small v1.12.1 lets the app recover the old address itself, so nobody has to clear their
  browser cache; the AGENTS.md line left out of v1.12.0 ships with it._
- **Mind bank:** pelajaran Apache dilengkapi catatan bahwa browser menyimpan 301 sampai cache-nya
  dibersihkan (pilihan "Tambahkan (Disarankan)"), rilis v4.8.2 · Pemilik.
  _The mind bank's Apache lesson gains the note that browsers keep a 301 (v4.8.2)._

## Baris Semua Fitur Bisa Dibuka / Every Feature Row Opens (2026-12-31, v1.12.1)

Pemilik melaporkan: "KOK EACH MODUL/FITUR DI SEMUA FITUR GAKBISA DIKLIK SIH". Hanya kolom ID yang
menjadi tautan, dan Fitur tanpa baris progres menampilkan "–" di kolom itu.
_The owner reported that the features in Semua Fitur could not be clicked: only the ID column was
a link, and a feature without progress rows shows "–" there._

- **Rincian dari developer (UX diserahkan, dilaporkan):** nama Fitur menjadi tautannya, dan klik di
  bagian lain baris juga membuka halaman Fitur. Semua tabel yang memakai `ResponsiveTable`
  (skenario di Skenario Uji, folder Fitur, dan UAT, serta Bug Reporting) ikut begitu. Tombol,
  sakelar, kotak centang, dialog dari baris, klik dengan Ctrl/Shift/Alt/Cmd, dan memilih teks
  tidak membuka halaman · developer.
  _The feature name is the link and a click anywhere on the row opens it, in every table on
  ResponsiveTable; the row's own controls, dialogs opened from it, modifier clicks and text
  selection do not navigate._

## Hapus Data Karirhub dan Impor Ulang / Reset Karirhub and Import Again (2026-12-31, v1.12.1)

Pemilik bingung dengan impor bertahap dan meminta: "GIMANA KALAU DELETE DULU SEMUA DATANYA TERUS GW
IMPORT BARU ... DATANYA HARUS SUDAH CLEAN TERMASUK FASE-FITUR/MODUL-UAT-BUG REPORTING, SEMUANYA!!"
_The owner asked to delete all the data first and import it fresh, clean, for every part._

- **Cara menghapus:** "Hapus Proyek, Buat Ulang (Disarankan)". Backup server dulu, hapus proyek
  lewat tombol Hapus Proyek (Super Admin), lalu buat lagi dengan kode dan nama yang sama. Pemilik
  sendiri yang menjalankan di live; developer hanya memberi langkahnya · Pemilik.
  _Back up, delete the project with Hapus Proyek, create it again with the same code and name; the
  owner runs it on live._
- **Skenario Fase 2:** "Versi 3, Paling Lengkap (Disarankan)", yaitu sheet "... 3". CDC Campus 3
  masuk ke Fitur "CDC - White Label" di Fase 3 · Pemilik.
  _Phase 2 uses the complete "... 3" sheets; CDC Campus 3 goes to "CDC - White Label" in Phase 3._
- **Hasil UAT Fase 1:** "Masukkan dengan Nama Penguji" · Pemilik.
  _Phase 1 results are imported with the testers' names._
- **Bug Reporting:** ketiganya, "Temuan Gagal UAT Fase 1 (Disarankan)", "Aduan Bug/Error
  (Disarankan)", dan "Usulan Fitur" · Pemilik.
  _All three sets: failed Phase 1 findings, bug complaints and feature requests._
- **Rincian dari developer (dilaporkan):** semua skenario berstatus Siap Diuji; jenis uji di luar
  daftar TestBoard (Nonfungsional, Keamanan, Audit, Pelaporan) menjadi Lainnya; awalan "[FSD-...]"
  dipindah ke Referensi Kebutuhan; gambar contoh di skenario menjadi Dokumen Acuan. Hasil tanpa
  nama penguji ditulis "Tidak tercatat", hasil tanpa tanggal diberi 30 Juli 2026, dan 2 hasil
  diambil dari Tracker karena file UAT menulisnya Belum Diuji atau kosong. Satu hasil Calendar
  Service di luar pilihan Pemilik tidak ikut. Tanggal aduan yang terbaca bulan/hari oleh Excel
  dibalik lagi (5 aduan); aduan dicatat di Fase 1 tanpa Fitur, pelapornya "Pengguna Karirhub".
  Tingkat Dampak yang kosong (2 masalah) dan Prioritas yang kosong (4 masalah) memakai bawaan
  TestBoard, yaitu Sedang. Alamat email di isian disamarkan, baris lanjutan digabung, dan gambar
  kembar dibuang lewat SHA-256 · developer.
  _All scenarios ready; unknown test types become Lainnya; "[FSD-...]" prefixes move to the
  requirement reference; sample pictures become reference documents; missing testers are
  "Tidak tercatat", missing dates 30 July 2026, 2 results come from the Tracker, one Calendar
  result outside the owner's scope stays out; month/day dates are swapped back; complaints sit in
  Phase 1 without a feature; 2 blank impacts and 4 blank priorities take the default, Medium;
  e-mails are masked, continuation rows merged, duplicate pictures dropped by SHA-256._
- **Tempat berkas:** berkas siap impor dan skrip pembuatnya ada di folder referensi pribadi di luar
  repo, tidak pernah di git · developer.
  _The ready files and the script that builds them stay in the private references folder, never
  in git._

## Impor Besar di Latar Belakang / Big Imports in the Background (2026-12-31, v1.12.1)

Uji coba lokal dengan berkas asli menunjukkan Terapkan butuh 45, 93, dan 131 detik, karena setiap
gambar dioptimalkan dan diperiksa. Server di depan TestBoard berhenti menunggu setelah sekitar 60
detik, jadi Pemilik akan melihat galat padahal impornya tetap berjalan, dan mengulang bisa
mencatat gambar dua kali.
_A local dry run with the real files took 45, 93 and 131 seconds to apply; the proxy in front
stops waiting after about 60 seconds, so the owner would see an error while the import went on,
and trying again could record pictures twice._

- **Rincian dari developer (dilaporkan):** Terapkan menunggu 20 detik. Impor yang selesai dalam
  waktu itu menjawab seperti biasa; yang belum selesai dilanjutkan di server dan browser
  menanyakan kemajuannya tiap 2 detik ("Menerapkan 45 dari 90 Baris"). Satu proyek menjalankan
  satu impor pada satu waktu; menekan Terapkan lagi mengikuti impor yang sama. Pekerjaan disimpan
  di memori saja (tanpa migrasi); setelah server dimulai ulang, baris yang sudah tertulis tetap
  ada dan berkas yang sama bisa diperiksa lagi · developer.
  _Apply waits 20 seconds; a quick import answers as before, a slower one carries on on the server
  while the browser asks for its progress every 2 seconds. One import per project at a time;
  pressing again follows the same job. Jobs live in memory only (no migration)._
- **Impor ulang tanpa gambar ganda (2027-01-01, dilaporkan):** di uji coba yang sama, pratinjau
  impor ulang akan menyimpan lagi 32 gambar skenario dan 81 gambar masalah yang sudah ada. Kodenya
  juga tidak memasang gambar baru di baris skenario yang isinya tidak berubah. Kini berkas dikenali
  dari SHA-256 isinya: yang sudah ada di item itu tidak disimpan lagi, dan gambar baru selalu
  sampai. Uji coba ulang dengan berkas asli: pratinjau kedua menunjukkan 903 skenario dan 82
  masalah Tidak Berubah, tanpa gambar baru · developer.
  _In the same dry run, a second preview would have stored 32 scenario and 81 problem pictures
  again, and a new picture on an unchanged scenario row never arrived; files are now known by the
  SHA-256 of their bytes, so existing ones are not stored again and new ones always arrive. A
  second dry run shows 903 scenarios and 82 problems unchanged, with no new pictures._

## Hapus Proyek dengan Data Lama / Deleting a Project with Old Data (2027-01-01, v1.12.2)

Hapus Proyek Karirhub di live berhenti dengan "Terjadi kesalahan. Silakan coba lagi.". Database
membatalkan seluruh penghapusannya, jadi data live tetap utuh.
_Deleting the live Karirhub stopped with the generic error; the database rolled the whole deletion
back, so the live data is intact._

- **Rilis kecil v1.12.2 tanpa bertanya dulu (2027-01-01, dilaporkan):** perbaikan kecil yang tidak
  mengubah makna (AGENTS.md bagian 2) dan menghalangi reset yang sudah disetujui Pemilik. Kartu
  meja beserta anggotanya, kelompok skenario, Fitur, dan Fase kini dihapus lebih dulu, baru baris
  proyeknya. Isi yang ikut terhapus tetap sama seperti sebelumnya · developer.
  _A small fix that keeps the meaning and blocked the approved reset, released directly and
  reported; the child tables now go before the project row, and what a project delete removes is
  unchanged._

## Data Karirhub Tanpa Kembar / Karirhub Data Without Duplicates (2027-01-01)

Setelah menghapus proyek di live, Pemilik menilai berkas siap impor yang pertama belum bersih:
"COBA DIBERSIHIN DULU DATANYA SAMPE TUNTAS! GAK ADA DUPLICATE!". Setiap Fitur harus berisi
skenario, dan Bug Reporting "berdiri sendiri tetapi bisa saja dikaitkan dengan fase dan/atau
fitur/modul". Pemilik juga meminta folder proyek dirapikan.
_After deleting the live project, the owner found the first ready files not clean enough: no
duplicates at all, scenarios inside every feature, and problems that stand alone but may link to a
phase or feature. The owner also asked for a tidy project folder._

- **Masalah kembar:** "Gabungkan Jadi Satu (Disarankan)". Kode yang lebih lama dipakai, kedua isi
  laporan disimpan menurut urutan tanggal, semua foto disimpan, status mengikuti laporan terakhir,
  dan tingkat dampak serta prioritas diambil yang lebih tinggi. Pasangannya ADU-KH-001 + 033,
  002 + 037, 003 + 034, 042 + 053, 047 + 048, 051 + 054, serta BUG-UAT-INV-KL-045 + 047 dan
  048 + 049. Jumlahnya turun dari 82 menjadi 74 masalah · Pemilik.
  _Twin problems are merged: the older code stays, both reports are kept in date order with every
  picture, the status follows the latest report, and the higher impact and priority win; 82
  problems become 74._
- **Aduan pengguna:** "Berdiri Sendiri, Fitur Bila Jelas (Disarankan)". Aduan dan usulan tidak
  diberi Fase. Hanya empat yang dikaitkan ke Fitur karena namanya jelas sama: ADU-KH-011 dan 013
  ke KH-DEV-001, ADU-KH-039 ke KH-DEV-002, dan ADU-KH-040 ke KH-DEV-008 (Role Admin). Temuan gagal
  UAT tetap di Fase 1 bersama Fiturnya · Pemilik.
  _Complaints stand alone without a phase; only four link to a feature whose name is plainly the
  same; failed UAT findings stay in Phase 1 with their feature._
- **Fitur tanpa skenario:** "Biarkan Kosong Dulu (Disarankan)". Sebelas Fitur yang tidak punya
  skenario di sumber mana pun tetap masuk ke Fase-nya dengan 0 skenario; tidak ada skenario yang
  dikarang · Pemilik.
  _Eleven features with no scenarios in any source join their phase empty; nothing is invented._
- **Susunan folder:** "Susunan Baru Lengkap (Disarankan)". Repo pindah ke `Aplikasi/`; data tim ke
  `Data Karirhub/` (`1 Sumber dari Tim`, `2 Ekspor Live 1 Januari 2027`, `3 Siap Impor`, `Skrip`);
  rancangan awal dan pratinjau lama ke `Arsip/`. Spesifikasi yang isinya sama persis disimpan satu
  saja; tidak ada berkas lain yang dihapus (ADR 0001) · Pemilik.
  _The repo moves to Aplikasi/, the team's data to Data Karirhub/, the early design and old
  previews to Arsip/; only a byte-identical copy of the specification was removed._
- **Rincian dari developer (dilaporkan):** satu baris progres per Fitur. Yang dipakai baris yang
  diperbarui terakhir (KH-DEV-007 dan KH-DEV-008, 24 September 2026), sedangkan KH-DEV-005 dan
  KH-DEV-006 (6 Juli 2026) dilepas, jadi kode Fitur Calendar Holiday Services menjadi KH-DEV-007
  dan Role Admin menjadi KH-DEV-008. Judul 248 skenario KH-DEV-009 diberi awalan "Lapor Loker:"
  atau "Lapor Perusahaan:", karena kedua formulir punya 61 pasang judul yang sama. Titik di akhir
  123 judul dihapus. Sepuluh judul yang diawali nama kolom sistem (misalnya
  `monthly_approved_quota`) tetap berhuruf kecil, karena itu nama teknis. Aktor dan Kategori
  sudah seragam. Prioritas yang kosong di laporan kedua tidak dihitung sebagai penilaian. Foto
  yang isinya sama persis di dua laporan disimpan sekali (81 menjadi 78 berkas, 73 foto berbeda,
  tidak ada yang hilang). Aduan tentang usulan kini "Diusulkan", bukan "Diadukan" · developer.
  _One progress row per feature, the latest kept, so Calendar becomes KH-DEV-007 and Role Admin
  KH-DEV-008; the Lapor Loker and Lapor Perusahaan titles get a prefix (61 same-title pairs);
  final periods go; titles that start with a field name stay lower case; a blank priority is not
  an assessment; identical pictures in merged reports are kept once, none lost._

## Aksi Massal di Setiap Daftar / Bulk Actions on Every List (2027-01-01)

Pemilik bertanya kenapa website belum punya sistem bulk untuk CRUD dan memintanya di semua daftar.
Dari 18 daftar, hanya Bug Reporting, Skenario Uji, dan Skenario di dalam UAT yang punya kotak
centang, dan belum ada Hapus Sekaligus di daftar mana pun. Putaran Fitur dengan pratinjau layar:
_The owner asked why the site had no bulk CRUD and wanted it on every list. Of 18 lists only Bug
Reporting, the scenario list and the scenarios inside a UAT had checkboxes, and none could delete
many at once. Feature round with screen previews:_

- **Bentuk:** "Kotak Centang Selalu Tampil (Disarankan)". Bilah seperti Bug Reporting dipasang di
  setiap daftar: jumlah terpilih, Ubah Sekaligus, Hapus Sekaligus, Batal Pilih, dan Pilih Semua
  Hasil Saringan. Di HP bilahnya menempel di bawah layar (mind bank `mutu.md` bagian 12) · Pemilik.
  _Always-visible checkboxes and the Bug Reporting bar on every list, pinned to the bottom on
  phones._
- **Hapus Sekaligus:** "Sama dengan Hapus Satu per Satu (Disarankan)". Setiap item mengikuti aturan
  tombol Hapus-nya sendiri (ADR 0028): yang sudah diuji diarsipkan beserta buktinya, isi Fase
  dipindah ke Fase tujuan yang dipilih di dialog. Dialog menyebut jumlah dan akibatnya lebih dulu;
  item yang tidak bisa dihapus dilewati dan disebut alasannya. Untuk Proyek dan Akun, Super Admin
  mengetik jumlahnya dulu · Pemilik.
  _Each item follows its own delete rules; the dialog names the count and consequences first;
  refused items are skipped with the reason; projects and accounts need the count typed._
- **Tambah Sekaligus:** "Tempel atau Impor, dengan Pratinjau (Disarankan)". Anggota Proyek, Fase,
  UAT, Proyek, dan Kelompok Skenario bisa ditambah banyak sekaligus: tempel baris dari Excel atau
  unggah templat, lalu periksa pratinjau sebelum ditambahkan. Daftar lain sudah punya impor atau
  Buat Banyak · Pemilik.
  _Members, phases, UATs, projects and scenario groups gain paste-from-Excel or template import
  with a preview; the other lists already had an import or a create-many form._
- **Detail yang diputuskan developer (diserahkan Pemilik, dilaporkan di v1.13.0):**
  _Developer details (delegated by the owner, reported with v1.13.0): verbs follow the single
  buttons (Remove, Discard, Delete); changes that cut access ask first; the signed-in account is
  skipped when a selection would switch it off or change its role, enforced by the server and the
  demo; members have no bulk edit (one task each); a UAT added without feature codes gets every
  feature folder of its phase._
  - Kata kerja mengikuti tombol satu per satu: Keluarkan Sekaligus untuk Anggota Proyek, Peserta
    UAT, Skenario di UAT, dan Folder Fitur di Fase (tidak ada yang hilang, dialognya tidak menyebut
    "tidak bisa dikembalikan"); Buang Sekaligus untuk Laporan Publik; Hapus Sekaligus di daftar
    lain.
  - Perubahan yang memutus akses ditanyakan dulu dengan kata-kata dialog satu per satu: arsipkan
    proyek, nonaktifkan akun, ganti peran di situs, serta nonaktifkan atau aktifkan lagi kartu meja.
  - Akun Super Admin yang sedang dipakai dilewati bila pilihan akan menonaktifkan akun atau
    mengganti perannya, seperti saat menghapus; aturannya di server dan mode demo, bukan hanya di
    halaman.
  - Anggota Proyek tidak punya Ubah Sekaligus: setiap anggota punya satu tugas (ADR 0019).
  - UAT yang ditambahkan tanpa Kode Fitur mendapat semua folder Fitur di Fase-nya, termasuk Fitur
    yang hanya punya skenario di Fase itu.

## Nama di Meja, Satu Daftar Masalah, dan Formulir Publik / Names at the Table, One Problem List, the Public Form (2027-01-02)

Pemilik mengirim empat tangkapan layar dan tiga hal dari sisi pengguna: cara memakai QR belum jelas
dan tidak ada di Panduan ("Apakah mereka harus login sebagai user ketika sudah mendapat qr/link?"),
formulir publik menanyakan Fase ("kan publik gatau fase apa"), dan apakah hasil yang tidak sesuai di
UAT langsung masuk ke Bug Reporting. Ketiganya dijawab dulu dengan keadaan saat itu, lalu Putaran
Fitur dengan pratinjau layar (ADR 0033):
_The owner sent four screenshots and three questions: whether people with a QR code or a link must
sign in (the guide did not say), why the public form asks for a phase, and whether a failed UAT
result goes straight into Bug Reporting. Answered first, then a Feature round with screen previews:_

- **QR Kartu Meja:** "Tanpa Login, Nama Wajib (Disarankan)". Pindai, pilih atau tulis nama, lalu
  langsung menguji; setiap hasil menyebut pengisinya. Caranya ditulis di Panduan, di kartu cetak,
  dan di halaman Masuk. Email tetap ditanya sekali dan hanya untuk kontak · Pemilik.
  _No sign-in, but a name is required. The way is written in the guide, on the printed card and on
  the sign-in page; the e-mail is still asked once, for contact only._
- **Fitur di formulir publik:** "Dicentang Admin (Disarankan)". Begitu formulirnya dibuka, semua
  Fitur tercentang dan Admin membuang yang belum boleh dilihat publik. Selalu ada "Tidak Tahu /
  Lainnya" dan isian bebas "Di halaman mana?", tanpa Fase. Laporannya tetap masuk ke daftar Bug
  Reporting yang sama · Pemilik.
  _Features ticked by an Admin, all of them at first; always "Don't Know / Other" and a free text, no
  phase; reports land in the same Bug Reporting list._
- **Tidak Bisa Dicoba:** "Masuk Bila Karena Error (Disarankan)". Alasan "Halaman error atau tidak
  bisa dibuka" ikut masuk ke Bug Reporting beserta foto layarnya; alasan lain tercatat di hasil UAT
  saja. Tidak Sesuai selalu masuk, dari kartu meja maupun dari penguji yang login · Pemilik.
  _"Could Not Try" becomes a problem only when the page shows an error, with a photo; "Not as
  Expected" always does, from tables and signed-in testers alike._
- **Detail yang diputuskan developer (diserahkan Pemilik, dilaporkan di v1.14.0):**
  _Developer details (delegated by the owner, reported with v1.14.0): at most 30 names per table, and
  answers saved on a phone without a name wait for one; the tester sees open problems that are the
  same or alike before saving, their own first, and never finished ones; features made later are not
  ticked for the public by themselves; a Source filter and a Public Report badge; one frame for every
  dialog; phone notices at the top and bulk buttons in two equal columns; dialog titles that ask are
  titles too; signed-in participants may record results for the features of their group or name._
  - Paling banyak 30 nama per meja. Jawaban yang tersimpan di HP tanpa nama menunggu sampai nama
    dipilih, tidak dibuang.
  - Sebelum menyimpan hasil yang bermasalah, penguji melihat masalah terbuka yang sama atau mirip.
    Masalah yang pernah ia laporkan di skenario itu terpilih lebih dulu; yang sudah selesai tidak
    ditawarkan.
  - Fitur yang dibuat setelah formulir publik dibuka tidak tercentang otomatis, supaya Fitur yang
    belum diumumkan tidak ikut tampil.
  - Bug Reporting mendapat saringan Sumber dan tanda Laporan Publik. Nama Fitur tampil di bawah
    judul setiap baris, dan kartu peninjauan menyebut Fitur serta halaman yang ditulis pelapor.
  - Semua jendela memakai satu rangka: judul dan tombolnya selalu terlihat, hanya isinya yang
    digulir, dan jaraknya ke tepi layar sama.
  - Di HP, pemberitahuan tampil di bawah kepala halaman. Tombol kepala halaman, tombol kartu meja,
    dan tombol aksi massal tersusun dalam dua kolom yang sama lebar.
  - Rentang tanggal: satu hari ditulis sekali, dan ujung yang belum ada ditulis dengan kata ("Mulai
    9 Nov 2026"). Berita Acara dan Daftar Hadir cetak tetap memakai gaya resminya.
  - Di kartu proyek dan Beranda Proyek, Hapus Proyek menjadi tombol terakhir.
  - Judul jendela yang berupa pertanyaan ikut memakai huruf judul ("Hapus Proyek ...?").
  - Peserta yang login bisa mencatat hasil untuk Fitur kelompoknya atau Fitur atas namanya.
- **Impor ulang Karirhub:** sudah dijalankan Pemilik di live. Isinya diperiksa Pemilik lain hari dan
  tidak dikejar · Pemilik.
  _The owner has run the live re-import and checks its contents another day._
- **Nama folder repo:** di komputer Pemilik folder repo kini bernama `Aplikasi TestBoard Pasker ID/`,
  sebelumnya `Aplikasi/` (ADR 0001).
  _The repo folder on the owner's computer is now called Aplikasi TestBoard Pasker ID._

## Foto Bukti dan Tabel Progres Publik / Evidence Photos and the Public Progress Table (2027-01-02)

Pemilik tidak menemukan satu pun foto bukti di Fase yang sudah diuji, lalu menunjukkan sheet progres
timnya dan ingin tabel seperti itu tampil di depan untuk Fitur yang dinyalakan. Foto adalah kesalahan
tampilan dan langsung dibetulkan (ADR 0034). Untuk tabelnya, dua pertanyaan dengan pratinjau layar
(ADR 0035):
_The owner found no evidence photo in a tested Fase, then showed the team's progress sheet and asked
for a table like it on the front page. The photos were a fault of the pages and were fixed right away;
the table was settled with two questions and screen previews:_

- **Bentuk:** "Satu Tabel Seperti Sheet (Disarankan)". Semua Fitur publik dalam satu tabel urut ID,
  warna baris menurut tahap, tiga jumlah tahap di atas, pencarian, serta saringan Fase dan Tahap. Di
  ponsel satu kartu per Fitur · Pemilik.
  _One table like the sheet, in the order of the IDs, with row colours, totals, a search and two
  filters; cards on a phone._
- **Kolom yang boleh dilihat publik,** selain Fase, Fitur, Tahap, dan Target Selesai: "ID dan
  Sprint/Rilis (Disarankan)", "Status dan % Progres (Disarankan)", serta "Dev %, QA %, dan UAT %".
  "Product Owner dan Prioritas" tidak dipilih, jadi mati sejak awal · Pemilik.
  _Ten columns are on; Product Owner and priority were not chosen and stay off._
- **Setiap kolom punya sakelar sendiri:** "tabel itu untuk per-variabel-nya bisa ada toggle on/off-nya
  juga kan, seharusnya!". Ada di Pengembangan › Semua Fitur › Atur Kolom, berlaku untuk semua Fitur
  publik di proyek itu · Pemilik.
  _Every column has its own on/off switch, for all public Fitur of the project._
- **Detail yang diputuskan developer (diserahkan Pemilik, dilaporkan di v1.15.0):**
  _Developer details (delegated, reported with v1.15.0): the last update is a thirteenth column, off
  from the start; a column that is off never leaves the server; a Fitur on hold is pink whatever its
  stage; photos show on phases, folders, scenarios, UATs and lists, with the last tested first; the
  upload box in the Evidence Center waits behind its button._
  - Update Terakhir menjadi kolom ketiga belas dan mati sejak awal.
  - Kolom yang mati tidak dikirim server, dan Tindak Lanjut tidak ada di daftar sakelar.
  - Baris Fitur yang Ditunda berwarna merah muda, apa pun tahapnya, seperti di sheet tim.
  - Foto bukti tampil di halaman Fase, folder Fitur, skenario, UAT, dan setiap daftar; yang terakhir
    diuji lebih dulu. Foto & Bukti bisa disaring menurut Fase, Fitur, UAT, dan tempat dipakainya.
  - Kotak unggah di Foto & Bukti terbuka dari tombolnya, supaya fotonya langsung terlihat.

## Kode Huruf di Data Impor / Character Codes in Imported Data (2027-01-02)

Pembaca Excel TestBoard menyimpan kode seperti `&#8220;` di tempat tanda kutip dan tanda pisah. Dari
salinan data yang sama, yang kena 71 skenario dan keterangan 23 masalah. Satu pertanyaan dengan contoh
sebelum dan sesudahnya:
_TestBoard's Excel reader stored codes such as "&#8220;" where a mark belongs. One question, with a
before and after:_

- **Data live:** "Ya, Bersihkan (Disarankan)". Migrasi `0024` berjalan bersama `update.sh` dan hanya
  mengganti tiga kode itu dengan tandanya, termasuk di salinan versi skenario. Isi lain, tanggal ubah,
  foto, dan hasil uji tetap · Pemilik.
  _Clean the live data: migration 0024 runs with update.sh and replaces only those three codes._
- **Log aktivitas tidak diubah** dan tetap mencatat kode lamanya, karena log adalah catatan kejadian ·
  developer.
  _The activity log keeps the old codes: it records what happened._
