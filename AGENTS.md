# AGENTS.md - TestBoard Pasker ID

Aturan kerja untuk AI dan developer di proyek ini. Setiap aturan ditulis dalam Bahasa Indonesia,
diikuti terjemahan Inggrisnya. Disalin dari mind bank `ai-mind-bank` v4.11.0.
_Working rules for any AI or developer on this project. Every rule is in Indonesian, then English.
Copied from the ai-mind-bank v4.11.0._

> **Baca dulu sebelum mengubah apa pun** / **Read first, before changing anything:**
>
> 1. [`docs/ai/HANDOFF.md`](docs/ai/HANDOFF.md) - posisi terakhir dan langkah berikutnya / where work
>    stands and what comes next. **Selalu / Always.**
> 2. [`docs/ai/MEMORY.md`](docs/ai/MEMORY.md) - kondisi dan peta proyek / the project's state and map.
>
> Dibuka bila menyangkut pekerjaannya / Opened when the job touches them:
>
> - [`docs/ai/DECISIONS.md`](docs/ai/DECISIONS.md) - keputusan dan alasannya / decisions and why.
> - [`docs/ai/LESSONS.md`](docs/ai/LESSONS.md) - jebakan teknis / technical traps.
> - [`docs/ai/HISTORY.md`](docs/ai/HISTORY.md) - riwayat per rilis / the history, release by release.
> - [`docs/adr/`](docs/adr/) - keputusan arsitektur / architecture decisions.
> - Repo ini publik, jadi standar mind bank tidak disalin; aturan yang relevan ada di bagian 10. Nama
>   berkas standar di bawah ini (`mutu.md`, `kode.md`, dan lainnya) ada di mind bank Pemilik yang
>   privat / this repo is public, so the mind bank standards are not copied: the relevant rules are in
>   section 10, and the file names below sit in the owner's private mind bank.

---

## 1. Tentang Proyek / About the Project

- **Apa / What:** alat UAT dan bug tracking Pusat Pasar Kerja (Kemnaker): Pengembangan (semua Fitur dicatat di sini dulu, dengan progres dari workbook tim), Fase › Fitur › Skenario, UAT untuk acara uji bersama, Bug Reporting, halaman publik / UAT and bug tracking for Pusat Pasar Kerja
- **Live:** https://paskerid.kemnaker.go.id/testboard/ · **Repo:** Pusat-Pasar-Kerja/testboard-pasker-id (publik / public)
- **Pemilik / Owner:** Pemilik produk di Pusat Pasar Kerja / the product owner at Pusat Pasar Kerja
- **Pembaca / Readers:** Admin dan Super Admin (tim Pasker), Pengguna UAT, peserta meja (kartu QR, banyak yang lanjut usia), publik, pimpinan / admins, UAT users, table participants, the public, leaders
- **Bahasa / Languages:** antarmuka / interface ID + EN; isi / content ID (skenario dan masalah ditulis tim) / ID
- **Hosting:** VPS (LAMPP Apache 2.4 + Node 24 + MariaDB 10.4) di belakang firewall yang memegang https; update lewat `./update.sh` / a VPS behind a firewall that terminates https

## 2. Mulai dengan Bertanya / Start by Asking

- **Sebelum proyek baru atau fitur besar**, ajukan pertanyaan dari `pertanyaan.md` kepada Pemilik. Di Claude Code pakai AskUserQuestion; di AI lain
  pakai pertanyaan pilihan bernomor. Satu putaran berisi paling banyak 4 pertanyaan, masing-masing
  dengan satu rekomendasi.
  _Before a new project or a big feature, ask the owner the questions in
  pertanyaan.md (AskUserQuestion, or numbered multiple choice elsewhere), at most 4 per round, one
  recommendation each._
- **Jangan melangkahi pendapat Pemilik.** Setiap keputusan ditanyakan dulu: arah dan fitur,
  tampilan, isi yang dibaca orang, data dan akun, biaya, serta menghapus apa pun. Jangan menulis
  atau mengubah sesuatu yang belum dipastikan, dan catat setiap jawaban di `docs/ai/DECISIONS.md`.
  _Never override the owner's opinion: every decision is asked first; never write or change what
  is not confirmed; record every answer in DECISIONS.md._
- **Rekomendasi hanya saran;** Pemilik yang memilih. Bila ragu apakah sesuatu termasuk keputusan,
  anggap itu keputusan dan tanyakan.
  _A recommendation is only a suggestion; the owner chooses. When unsure whether something is a
  decision, treat it as one and ask._
- **Perbaikan kecil yang tidak mengubah makna** (salah ketik, format, nomor versi saat rilis yang
  sudah disetujui) boleh langsung dikerjakan, tetapi selalu dilaporkan.
  _Small fixes that keep the meaning (typos, formatting, version numbers in an approved release)
  may be done directly, but are always reported._
- **Bila Pemilik bingung**, jelaskan dengan perumpamaan sederhana, lalu tanyakan ulang dengan pilihan
  yang lebih sedikit.
  _If the owner is confused, explain simply and ask again with fewer options._

## 3. Standar Mutu / Quality Standards (`mutu.md`)

- **Sempurna untuk profesional seperti presiden dan menteri.** Kata Pemilik: _"be obsessive,
  perfectionist, and aesthetic."_
  _Flawless for professionals such as presidents and ministers._
- **Media publik selalu HD**, dan tetap dikompres.
  _Public media always HD, still compressed._
- **Gerak halus di mana pun**, dan diam saat "kurangi gerakan" aktif. **Simetris dan diukur**, di
  desktop dan HP (375 px).
  _Smooth motion everywhere, still with reduce motion; symmetric and measured, desktop and phone._
- **Title Case (EN) / PUEBI (ID)** untuk semua label lewat `titleCase()`. Nama ditulis persis
  seperti sumber resminya.
  _Title Case / PUEBI for every label; names as official sources write them._
- **Antarmuka wajib Inggris dan Indonesia**, sebagai bagian dari aksesibilitas. Tombol aksesibilitas
  bulat bergambar manusia ada di setiap halaman.
  _English and Indonesian interface required (accessibility); the round accessibility button on
  every page._
- **Thumbnail JPEG di setiap tautan; short link + QR** untuk semua yang dibagikan ke umum; SEO tetap
  terjaga.
  _A JPEG preview on every link; short link + QR for public items; SEO kept._
- **Panduan detail dengan gambar layar** dalam bahasa sehari-hari; gambar diambil dari data contoh
  dan dibuat ulang dengan skrip. Bagian "Memakai AI" hanya tampil setelah login, tanpa nama produk.
  _A detailed guide with screenshots in everyday words, from sample data by script; "Using AI" only
  after sign-in, with no product names._
- **Aksi massal di setiap daftar:** centang per baris, Pilih Semua, Ubah Sekaligus, Hapus Sekaligus
  (ke arsip atau tong sampah bila ada), dan tambah sekaligus lewat impor dengan pratinjau.
  _Bulk actions on every list: row checkboxes, Select All, Edit and Delete Selected (to an archive
  or trash where there is one), and bulk add through an import with a preview._

## 4. Isi dan Riset / Content and Research

- **Riset menyeluruh dengan sumber;** tidak boleh kopong dan tidak boleh mengarang. Tulis dengan kata
  sendiri, dan tautkan sumbernya.
  _Research fully with sources; never empty, never invented; own words, linked._
- **Semua bisa diatur Administrator tanpa developer.** Tidak ada konten yang di-hardcode.
  _Everything is configurable by the administrator; nothing hard-coded._

## 5. Teknologi dan Kode / Technology and Code (`kode.md`)

- **Satu kode untuk Cloudflare dan VPS:** TypeScript; React + Vite + Tailwind; API Hono dengan satu
  `app.ts` yang dipakai `worker.ts` dan `node.ts`; database lewat adaptor (D1 / `node:sqlite`)
  dengan migrasi yang sama; skema zod bersama.
  _One codebase for Cloudflare and a VPS._
- **Hemat untuk paket gratis** (`hemat-cloudflare.md`): semua unggahan dikompres di browser, kerja berat di
  browser, cache edge untuk berkas publik, tanpa notifikasi berbayar.
  _Frugal for the free plan: compress every upload, heavy work in the browser, edge cache, no paid
  notifications._
- **Akun tanpa email/WhatsApp** (`akun.md`): 2FA, kode cadangan, kode reset dari admin, dan
  pemulihan Pemilik lewat Cloudflare.
  _Accounts without email or WhatsApp._
- **Migrasi** berurutan, dijaga, aman dijalankan dua kali, dan tidak pernah diubah setelah berjalan.
  Data live hanya diubah lewat migrasi.
  _Migrations numbered, guarded, idempotent, never edited; live data only through migrations._
- **Tes untuk setiap perubahan;** `npm run check` wajib lolos. Hasilnya dilihat di browser sebelum
  disebut selesai (`selesai.md`).
  _Tests for every change; check must pass; look in the browser before calling it done._
- **Git:** tarik dulu sebelum mulai bekerja, dan bandingkan dengan GitHub sebelum push commit dan tag
  (skill `rilis`), supaya tidak ada yang tertimpa. Commit, push ke `main`, dan tag SemVer untuk
  setiap rilis. Pesan commit menjelaskan apa dan kenapa. Commit, PR, dan kontributor tidak pernah
  menyebut AI. Riwayat tidak pernah ditulis ulang.
  _Pull before you start and compare with GitHub before pushing commits and tags, so nothing is
  overwritten; commit, push, tag; what and why; no AI in commits, PRs or contributors; never rewrite
  history._
- **Terasa disusun manusia, AI di belakang layar** (`inti/gaya.md`): teks, kode, redaksi,
  dan tampilan terasa dibuat developer profesional, tanpa "AI slop". Kontributor hanya manusia, dan
  website tidak pernah menyebut AI. `AGENTS.md` dan `docs/ai/` tetap di repo, tidak ditautkan dari
  README.
  _Made by people, AI behind the scenes: no AI slop; contributors are people only and the website
  never mentions AI; AGENTS.md and docs/ai stay in the repo, never linked from the README._

## 6. Keamanan dan Privasi / Security and Privacy (`keamanan.md`, `inti/guardrails.md`)

- **Kredensial tidak pernah tampil** di repo publik maupun privat: tidak di kode, dokumen, memori AI,
  pesan commit, log, maupun chat. Rujuk dengan namanya saja.
  _Credentials never appear anywhere; refer to them by name._
- **Rahasia diatur Pemilik** (Cloudflare Variables and Secrets; lokal di `.dev.vars`, yang diabaikan
  git). AI tidak pernah mengetik kata sandi. Pemilik login sendiri, dan AI logout bila diminta.
  _The owner sets secrets; the AI never types passwords; the owner signs in; sign out when asked._
- **Data pribadi asli** dan spreadsheet peserta tidak pernah masuk repo, tes, dokumen, atau memori.
  _Real personal data and participant sheets never enter the repo, tests, docs or memory._
- **Jangan pernah mengisi formulir live milik pihak lain.** Database live hanya dibaca untuk
  pemeriksaan.
  _Never submit others' live forms; the live database is read-only for checks._

## 7. Bekerja dengan Pemilik / Working with the Owner

- **Jelaskan dalam Bahasa Indonesia sederhana** apa yang dikerjakan dan kenapa. Usulkan istilah yang
  baik bila diminta.
  _Explain in plain Indonesian; propose good wording when asked._
- **Perubahan data live** ditanyakan dalam Bahasa Indonesia, dengan perbandingan sebelum/sesudah,
  penyebab, dan sumbernya. Hanya yang disetujui yang dikerjakan.
  _Live-data changes: ask with before/after, cause and sources; do only what is approved._
- **Setelah rilis, pastikan benar-benar live**, lalu laporkan apa adanya, termasuk yang belum
  diperiksa (`operasional.md`).
  _After a release, confirm it is live and report faithfully._

## 8. Alur Rilis / Release Flow (`operasional.md`)

Satu putaran pengembangan menjadi satu commit dan satu tag / One development round is one commit and
one tag.

1. Tarik versi terbaru / Pull the latest (`git pull --ff-only`).
2. `npm run check` lolos / passes.
3. `npm run version:set -- X.Y.Z`; kolom versi lockfile diubah dengan skrip / lockfile by script.
4. Perbarui / Update `CHANGELOG.md`, `README.md`, panduan admin / admin guide, `docs/ai/`.
5. Commit, `git tag -a vX.Y.Z`; bandingkan dengan GitHub / compare with GitHub; push `main` dan
   tag / and the tag, tanpa / never `--force`.
6. Pastikan versi dan migrasi live / Confirm the version and migrations live; laporkan / report.

## 9. Memori Proyek (Wajib) / Project Memory (Required)

Memori ada di repo supaya AI mana pun dan developer mana pun paham sejarah proyek ini. Tidak boleh
ada kredensial atau data pribadi di dalamnya.
_The memory lives in the repo so any AI and any developer understands the project's history. It
never holds credentials or personal data._

| Berkas / File          | Isi / Contents                                                                      | Kapan diperbarui / When to update         |
| ---------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------- |
| `docs/ai/HANDOFF.md`   | Posisi terakhir, yang gagal, langkah berikutnya / Where work stands, next steps     | Setiap pekerjaan ditutup / Every close    |
| `docs/ai/MEMORY.md`    | Kondisi terkini dan peta proyek / Current state and map                             | Bila keadaannya berubah / When it changes |
| `docs/ai/HISTORY.md`   | Walkthrough per rilis: permintaan, perubahan, persetujuan / Per-release walkthrough | Setiap rilis / Every release              |
| `docs/ai/DECISIONS.md` | Keputusan, alasan, siapa menyetujui / Decisions, reasons, approver                  | Setiap ada keputusan / Every decision     |
| `docs/ai/LESSONS.md`   | Jebakan teknis dan solusinya / Technical traps and fixes                            | Setiap menemukan jebakan / Every new trap |

- Tulis dalam dua bahasa (Indonesia lalu Inggris), singkat dan faktual, dengan tanggal.
  _Write both languages, short and factual, dated._
- Tulis seperti serah terima antardeveloper: orang baru dengan AI apa pun harus bisa melanjutkan
  hanya dari berkas ini (cara menjalankan, cara rilis, yang tertunda).
  _Write it as a handover between developers: a newcomer with any AI must be able to carry on from
  these files alone (how to run, how to release, what is pending)._
- Catatan memori ikut di-commit bersama perubahan kodenya.
  _Memory notes are committed with the code change they describe._
- Bila memori dan kode berbeda, percayai kode, lalu perbaiki memorinya.
  _If memory and code disagree, trust the code and fix the memory._
- Pelajaran yang berguna untuk proyek lain diusulkan ke mind bank (`skills/website/references/pelajaran.md` atau `inti/perangkat.md`), dengan
  izin Pemilik.
  _Lessons useful elsewhere are proposed to the mind bank, with the owner's approval._

## 10. Khusus Proyek Ini / Specific to This Project

_Aturan tambahan yang hanya berlaku di sini. Di repo publik, bagian ini juga memuat ringkasan
standar mind bank yang relevan, karena `docs/standards/` tidak disalin. / Extra rules that apply
only here; in public repos this section also holds the relevant mind bank rules, since
docs/standards/ is not copied._

- **Repo publik:** `AGENTS.md` dan `docs/ai/` ikut di git; `CLAUDE.md` hanya ada di komputer
  developer lewat `.git/info/exclude` (bukan `.gitignore`, yang terlihat publik). README tidak
  menautkan `AGENTS.md` atau `docs/ai/`; `CONTRIBUTING.md` menunjuk ke serah terima.
  _Public repo: AGENTS.md and docs/ai are tracked; CLAUDE.md stays local through
  .git/info/exclude; the README links neither; CONTRIBUTING.md points to the handover._
- **Cara bertanya di proyek ini:** keputusan UX yang rinci diserahkan ke developer (2026-11-24,
  pengguna di atas segalanya) dan dilaporkan. Arah, fitur baru, data dan akun, biaya, serta hapus
  tetap ditanyakan lewat Putaran Fitur: masalah dan pemakainya, apakah sama dengan yang sudah ada
  (dengan kata-kata Pemilik sendiri), tempat tampil, bentuk dengan pratinjau layar untuk setiap
  pilihan, dan isi awal.
  _UX details are delegated to the developer (users first) and reported; direction, new features,
  data and accounts, costs and deletions are still asked through the Feature round, which asks
  whether it is something that already exists and shows a screen preview of every option._
- **Satu rilis per putaran pengembangan** (2026-12-30): satu commit dan satu tag SemVer untuk
  seluruh putaran. Kerja di branch `develop`; `main` diperbarui otomatis setelah CI hijau (izin
  tetap Pemilik). Server: `cd /opt/lampp/htdocs/paskerid/public/testboard && ./update.sh`.
  _One commit and one tag per development round; work on develop; main follows green CI._
- **Sebelum push:** jalankan pemeriksa rilis mind bank (`skills/rilis/scripts/periksa.py vX.Y.Z`)
  dan cari jejak AI di berkas yang dibaca orang; hasilnya harus kosong:
  `git grep -IniE "claude|chatgpt|openai|anthropic|copilot|gemini|co-authored-by|generated with|as an ai" -- . ":!AGENTS.md" ":!CLAUDE.md" ":!docs/ai"`.
  _Before pushing, run the release checker and the AI-trace search; it must find nothing._
- **Panduan** (2026-12-30): detail, dengan tangkapan layar, dan memakai bahasa sehari-hari.
  Tangkapan layar hanya diambil dari mode demo (data contoh, tanpa data asli) dan dibuat ulang
  dengan skrip, sehingga ikut berubah bersama tampilannya. Bagian "Memakai AI" hanya tampil
  setelah login, tanpa nama produk AI, dan selalu mengingatkan agar data pribadi tidak dimasukkan.
  Website tetap tidak pernah menampilkan AI sebagai pembuatnya.
  _A detailed guide with screenshots in everyday words; screenshots come from demo mode only and
  are rebuilt by script; "Using AI" shows only after sign-in, names no AI product and always warns
  against personal data; AI never appears as the website's maker._
- **Lengkap** (ADR 0028 dan 0032): setiap item bisa ditambah, diubah, dan dihapus di halamannya
  sendiri, satu per satu maupun sekaligus; dialog Hapus menyebut akibatnya lebih dulu; bukti uji
  tidak pernah hilang diam-diam. Daftar baru langsung memakai `BulkTools`
  (`apps/web/src/components/bulk/`), dan aturan hapus serta izinnya ditulis sekali di fungsi yang
  dipakai tombol satu per satu (`apps/api/src/removal/`, `packages/shared/src/bulk-lists.ts`).
  _Every item can be added, edited and deleted on its own page, one by one and in bulk; the Delete
  dialog names its consequences first; nothing loses evidence silently. A new list uses BulkTools
  from the start, and its delete rules and permissions are written once, in the functions the
  single buttons use._
- **Label dan layar:** label disimpan sudah Title Case/PUEBI dan diperiksa `labels.test.ts`;
  tampilan diperiksa di 1536 x 776, 1920 x 1080, dan 375 px.
  _Labels are stored title-cased and tested; screens are checked at three sizes._
- **Teknologi berbeda dari bagian 5:** VPS dengan Apache, Node 24, dan MariaDB 10.4 (bukan
  Cloudflare/D1); akun dipulihkan dengan tautan dari Admin (tanpa 2FA, keputusan Pemilik).
  _Stack differs from section 5: a VPS with Apache, Node 24 and MariaDB 10.4; recovery links from
  an admin, no 2FA._
- **Data live** hanya lewat migrasi `database/migrations/` (dijaga, aman diulang). Jangan pernah
  menyambung ke database server; pemeriksaan live hanya membaca (health, bundle, halaman publik).
  Workbook asli (`*.xlsx`) dan data penguji tidak pernah masuk repo.
  _Live data only through guarded migrations; never connect to the server database; live checks
  only read; real workbooks and tester data never enter the repo._
- **Mode Mudah** untuk peserta lanjut usia: huruf besar, satu hal per layar, tombol besar.
  _Easy mode for older participants: large text, one thing per screen._
- **Menjalankan:** `npm run dev` (API + web + database lokal); mode demo tanpa database:
  `npm run dev:demo -w @testboard/web`. `npm run check` dan
  `npm run test:integration -w @testboard/api` wajib lolos sebelum push.
  _Run with npm run dev, or demo mode without a database; check and the integration tests must
  pass before pushing._
