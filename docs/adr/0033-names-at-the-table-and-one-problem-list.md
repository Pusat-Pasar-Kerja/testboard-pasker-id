# ADR 0033: Nama di Meja dan Satu Daftar Masalah / Names at the Table and One Problem List

- Status: Diterima / Accepted (v1.14.0, 2027-01-02). Mempertegas ADR 0016 dan 0021 (kartu meja, email
  sebagai kontak) serta ADR 0019 (Bug Reporting per proyek) / Sharpens ADR 0016, 0021 and 0019.

## Konteks / Context

Atasan Pemilik bertanya apakah peserta yang memindai QR harus login, karena caranya tidak tertulis di
Panduan. Dua hal lain ikut ditanyakan: isian Fase di formulir publik (publik tidak tahu Fase), dan
apakah hasil yang tidak sesuai di UAT langsung masuk ke Bug Reporting.

Keadaan sebelumnya: nama di meja boleh dilewati; hasil **Tidak Sesuai** dari meja masuk ke Bug
Reporting, tetapi dari penguji yang login tidak, kecuali ia menekan Laporkan Masalah; dan "Tidak Bisa
Dicoba" karena halaman error hanya tercatat di hasil UAT. Peserta yang login juga tidak bisa mencatat
hasil dari Tugas Saya bila Fiturnya datang dari kelompok atau dari namanya, bukan dari penugasan
skenario. Pemilik memilih satu jawaban untuk setiap hal lewat pratinjau layar (`docs/ai/DECISIONS.md`,
2027-01-02).

_The owner's superior asked whether people who scan a QR code must sign in, since the guide did not
say. Two more questions came with it: the Fase on the public form, which the public does not know, and
whether a failed UAT result goes straight into Bug Reporting. Until now a name at a table could be
skipped, only results from tables became problems by themselves, and signed-in participants could not
record results for features given to their group or name. The owner chose one answer for each._

## Keputusan / Decision

1. **Kartu meja tanpa login, nama wajib.** Peserta memindai QR atau mengetik kode 6 angka, memilih
   namanya, lalu langsung menguji. Nama yang belum ada ditulis di tempat (Nama Saya Belum Ada) dan
   masuk daftar meja itu, paling banyak 30 nama per meja. Email tetap ditanya sekali dan hanya untuk
   kontak (ADR 0021). Setiap jawaban, laporan, dan "Saya Juga Mengalami" wajib bernama; server menolak
   yang tanpa nama (`NAME_REQUIRED`).
   _A table card needs no sign-in, but a name is required: pick it, or write it on the spot (at most 30
   names per table). The e-mail is still asked once, for contact only. The server refuses an answer
   without a name._
2. **Jawaban lama tidak hilang.** Jawaban yang tersimpan di ponsel tanpa nama menunggu, dengan ajakan
   memilih nama, lalu terkirim sendiri setelah nama dipilih.
   _Answers waiting on a phone without a name are kept and go out once a name is chosen._
3. **Caranya tertulis di empat tempat:** Panduan, kartu cetak, halaman Masuk, dan halaman publik UAT.
   _The way is written in the guide, on the printed card, on the sign-in page and on the public UAT
   page._
4. **Satu daftar masalah.** Hasil **Tidak Sesuai** selalu masuk ke Bug Reporting dengan sendirinya,
   dari kartu meja maupun dari penguji yang login, dalam satu transaksi dengan hasilnya. **Tidak Bisa
   Dicoba** meminta satu alasan; hanya "Halaman error atau tidak bisa dibuka" yang juga masuk, dengan
   foto layar. Alasan lain tetap di hasil UAT.
   _One problem list: "Tidak Sesuai" always goes into Bug Reporting by itself, from tables and from
   signed-in testers, in the same transaction as the result. "Tidak Bisa Dicoba" asks for a reason; only
   an error page goes in too, with a photo._
5. **Tidak ada masalah kembar.** Sebelum menyimpan, penguji melihat masalah terbuka dari skenario yang
   sama dan yang kata-katanya mirip, lalu memilih Masalah Baru atau Sama dengan BUG-…. Masalah yang
   sudah ia laporkan di skenario itu terpilih lebih dulu. Masalah kedua dari skenario yang sama
   mendapat judul yang menyebut apa yang terjadi. Hasil uji tetap tidak pernah mengubah status masalah
   (ADR 0007).
   _No twins: the tester sees open problems of the same scenario and similar ones, and chooses a new
   problem or an existing one; their own is preselected. A result never changes a problem's status._
6. **Formulir publik menanyakan Fitur, bukan Fase.** Pilihannya hanya Fitur yang dicentang Admin di
   tab Tampilan Publik; saat pertama dibuka semuanya tercentang dan Admin membuang yang belum boleh
   terlihat. Selalu ada "Tidak Tahu / Lainnya" dan isian bebas "Di halaman mana?". Laporan masuk ke
   daftar yang sama dan menunggu ditinjau seperti sebelumnya.
   _The public form asks for the feature, never the Fase: the ones an Admin ticked (all at first), plus
   "Don't Know / Other" and the page in the reporter's own words. Reports land in the same list._
7. **Asal dan letaknya terlihat.** Laporan publik diberi tanda Laporan Publik, dan daftar bisa disaring
   menurut Sumber (UAT, Laporan Pengguna, Laporan Publik, atau Lainnya). Nama Fitur tampil di bawah
   judul setiap masalah. Kartu peninjauan menyebut Fitur yang dipilih pelapor dan halaman yang ia
   tulis.
   _The source and the place show: a badge on public reports, a Source filter, the feature below every
   title, and the chosen feature and written page on the review card._
8. **Siapa yang boleh mencatat ditentukan di server.** Peserta yang login boleh mencatat hasil skenario
   yang ditugaskan kepadanya, dan skenario dari Fitur kelompoknya atau Fitur atas namanya
   (`can_answer`). Simpan & Lanjut berpindah di antara skenario itu saja.
   _The server decides who may record: scenarios assigned to the person and those of the features of
   their group or name; "next" stays within them._

## Akibat / Consequences

- Tidak ada migrasi. Pilihan Fitur disimpan di `project_settings` (`bugs.report_features`); belum
  pernah dipilih (`null`) berarti formulir publik hanya menampilkan isian bebas.
  _No migration: the ticked features live in project_settings; never chosen means the public form shows
  only the free text._
- Penguji yang login tidak perlu lagi menekan Laporkan Masalah setelah hasil Tidak Sesuai. Tombol itu
  tetap ada untuk temuan tambahan.
  _Signed-in testers no longer report a failed result by hand; the button stays for extra findings._
- Jumlah masalah bertambah karena hasil dari penguji yang login kini ikut tercatat; pilihan "Sama
  dengan" menjaga agar tidak kembar.
  _More problems are recorded than before; the "same as" choice keeps them from doubling._
- Foto menjadi wajib untuk "Halaman error atau tidak bisa dibuka", sama seperti Tidak Sesuai (v1.8.0).
  _A photo is required for an error page, as for "Tidak Sesuai"._
