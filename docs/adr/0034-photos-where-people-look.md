# ADR 0034: Foto Bukti di Tempat Orang Melihat / Evidence Photos Where People Look

- Status: Diterima / Accepted (v1.15.0, 2027-01-02). Melengkapi ADR 0008 (unggah bukti), ADR 0021
  (hasil tanpa UAT), dan ADR 0027 (bukti wajib) / Completes ADR 0008, 0021 and 0027.

## Konteks / Context

Setelah hasil uji Karirhub diimpor ulang, Pemilik membuka Fase yang sudah diuji dan tidak menemukan
satu pun foto bukti, lalu menyangka fotonya tidak ikut masuk. Salinan lokal dari berkas impor yang sama
berisi 125 foto pada 76 dari 90 hasil uji. Fotonya ada, tetapi baru terlihat setelah sebuah hasil uji
dibuka satu per satu. Halaman Fase, folder Fitur, skenario, UAT, dan daftar masalah tidak memberi
tanda apa pun, dan Foto & Bukti tidak bisa disaring menurut Fase, Fitur, atau UAT.

_After the Karirhub results were imported again, the owner opened a tested Fase, found no photo at all
and concluded that they had not come along. A local copy of the same files holds 125 photos on 76 of
90 results: they were there, but only behind each single result. No page on the way gave a sign of
them, and the Evidence Center could not be narrowed to a Fase, Fitur or UAT._

## Keputusan / Decision

1. **Halaman Fase** punya bagian Foto Bukti dengan jumlah fotonya: satu kotak per skenario yang sudah
   diuji, yang terakhir diuji lebih dulu, paling banyak 12, lengkap dengan hasilnya. Klik foto untuk
   memperbesar, klik kodenya untuk membuka skenarionya, dan Lihat Semua Foto membuka Foto & Bukti yang
   sudah tersaring ke Fase itu.
   _A Fase page shows its evidence: one tile per tested scenario, tested last first, twelve at most,
   with the result. "View all" opens the Evidence Center narrowed to that Fase._
2. **Kartu Fase dan folder Fitur** menyebut jumlah fotonya, sehingga yang sudah diuji dikenali sebelum
   dibuka. Di folder Fitur ada Lihat Semua Foto untuk Fitur itu.
   _Fase cards and Fitur folders say how many photos they hold; a folder links to exactly those._
3. **Skenario** dibuka dengan Hasil Terakhir beserta fotonya. Tab Hasil menampilkan foto di bawah
   setiap hasil.
   _A scenario opens with its latest result and the photos; every earlier result shows its own._
4. **Daftar** (Semua Skenario, folder Fitur, skenario di UAT, dan Bug Reporting) punya kolom Foto.
   Fotonya dibuka tanpa meninggalkan daftar.
   _Lists have a Foto column; a photo opens without leaving the list._
5. **UAT** menampilkan foto yang dikumpulkan di UAT itu saja, di tab Ringkasan. UAT yang sudah selesai
   menampilkannya paling atas.
   _A UAT shows only its own photos, first when it is finished._
6. **Foto & Bukti** disaring menurut Fase, Fitur, UAT, dan Dipakai di (Hasil Uji, Masalah, Dokumen
   Acuan Skenario, Belum Dipakai). Jenis dan status file pindah ke Saring Lebih Lanjut, dan kotak unggah
   baru terbuka dari tombolnya, sehingga fotonya langsung terlihat.
   _The Evidence Center is filtered by place first; the upload box waits behind its button._
7. **Setelah impor,** jendelanya menyebut berapa foto yang tersimpan, di mana tampilnya, dan tautannya.
   Foto yang tidak ditemukan di berkas disebut tersendiri.
   _After an import the dialog says how many photos were stored, where they show, and which were
   missing._
8. **Aturan akses tidak berubah.** Yang tampil hanya berkas yang lolos pemeriksaan dan belum dihapus,
   dan hanya untuk anggota proyek. Halaman publik tidak berubah: foto masalah tetap hanya tampil bila
   Admin menyalakannya.
   _Access stays the same: checked files only, project members only. The public pages are unchanged: a
   problem's photo shows there only when an Admin allows it._

## Akibat / Consequences

- Tidak ada migrasi. Daftar mengambil fotonya dengan satu kueri per halaman (`evidenceThumbs`), dan
  jumlah per Fase dan Fitur dengan satu kueri per proyek (`photoCounts`).
  _No migration; one query per page of a list, one per project for the totals._
- Bentuk jawaban API bertambah: `evidence` di baris skenario, masalah, dan skenario UAT; `photos` di
  Fase dan Fitur; `code` di `usages`. `files` pada hasil sebuah skenario kini berisi daftar fotonya,
  bukan jumlahnya.
  _API answers grew; `files` of a scenario's result is now the list, not the count._
- Ingat waktu membuat daftar atau halaman baru: bila isinya hasil uji atau masalah, fotonya ikut
  tampil di sana.
  _A new page that shows results or problems shows their photos as well._
