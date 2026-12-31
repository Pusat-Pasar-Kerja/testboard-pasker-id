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
