# ADR 0030: Pengembangan Uses the Same Fitur as Fase

- Status: Diterima / Accepted (v1.11.0, 2026-12-31). Menggantikan bagian 1, 3, dan 4 ADR 0029 /
  Supersedes parts 1, 3 and 4 of ADR 0029.
  Bagian 7 diganti ADR 0035 (v1.15.0): satu tabel dengan sakelar per kolom / Part 7 superseded by
  ADR 0035: one table with a switch per column.
  Bagian 2 diganti ADR 0031 (v1.12.0): Fase di dalam Pengembangan / Part 2 superseded by ADR
  0031: phases inside Development.

## Konteks / Context

Setelah v1.10.0 live, Pemilik menjelaskan bahwa "Modul" di workbook progres adalah Fitur yang sama
dengan yang ada di dalam Fase, bukan induk terpisah. Urutannya: Pengembangan (induk pertama) ›
Fase (induk kedua) › UAT › Bug Reporting; Bug Reporting bisa berdiri sendiri atau dilaporkan dari
UAT. Satu Fitur bisa ada di beberapa Fase, tetapi harus tercatat di Pengembangan dulu. Semua Fitur
proyek, termasuk yang sudah ada, tercatat di Pengembangan, dan setiap Fitur punya saklar untuk
tampil di Beranda publik. Pemilik juga meminta tombol untuk melihat halaman publik dari ruang kerja.
_After v1.10.0 went live the owner explained that a workbook "Modul" is the very Fitur found inside
a Fase, not a separate parent: Pengembangan › Fase › UAT › Bug Reporting. A Fitur may be in several
Fase but must be recorded in Pengembangan first; every Fitur is listed there, each with a switch for
the public home page; and the workspace needs a way to open the public page._

## Keputusan / Decision

1. **Satu Fitur, satu catatan.** Fitur (`modules`) dicatat di Pengembangan. Setiap baris workbook
   adalah progres milik satu Fitur (`dev_items.module_id`, migrasi 0023). Nama yang muncul dua kali
   di workbook (dua rilis) menjadi satu Fitur dengan dua baris; baris terbaru di atas (Update
   Terakhir, lalu waktu simpan, lalu ID). Tabel dan unduhan tetap memuat setiap baris dengan ID-nya.
   QA % dan UAT % dihitung dari skenario Fitur itu sendiri. Aplikasi memakai kata "Fitur"; "Modul"
   hanya tersisa di judul kolom Excel "Modul/Fitur".
2. **Menu:** Pengembangan › Semua Fitur, lalu satu folder per label Phase yang berisi nama Fitur.
   Fitur tanpa baris atau tanpa Phase ada di Tanpa Fase. Nama Fitur membuka halaman Fitur yang sama
   seperti dari Fase, dengan kotak Progres Pengembangan di atas skenario. Pengguna, yang tidak
   membuka Fase, membaca halaman yang sama tanpa tombol ubah di `pengembangan/fitur/:id`. Alamat
   baris v1.10.0 (`pengembangan/:id`) dialihkan ke Fitur-nya.
3. **Masuk Fase hanya dari yang tercatat.** Tombol di halaman Fase bernama "Masukkan Fitur": memilih
   Fitur dari Pengembangan, atau mencatat Fitur baru lebih dulu lalu langsung mencentangnya. Server
   menolak Fitur yang belum tercatat (`FEATURE_NOT_RECORDED`).
4. **Keluarkan dan hapus.** Di Fase, "Keluarkan dari Fase" hanya mengeluarkan folder Fitur dari Fase
   itu atau dari semua Fase: skenario yang belum pernah diuji dihapus, yang sudah diuji diarsipkan
   bersama hasilnya, dan Fitur tetap tercatat di Pengembangan bersama progres dan masalahnya. "Hapus
   Fitur" hanya ada di Pengembangan, untuk Fitur yang tidak ada di Fase mana pun dan tidak punya
   skenario: baris progresnya ikut terhapus, dan masalahnya dipindah ke Fitur lain atau menjadi tanpa
   Fitur. Fitur yang hanya dipegang skenario arsip yang sudah diuji tidak bisa dihapus, supaya bukti
   uji tidak kehilangan Fitur-nya.
5. **Impor workbook.** Baris menemukan Fitur-nya lewat kolom Kode Fitur bila ada, lalu lewat Fitur
   barisnya sendiri, lalu lewat nama (huruf besar-kecil dan spasi tidak dibedakan), dengan pratinjau.
   ID KH-DEV tetap. Baris yang cocok memakai nama Fitur, dan pratinjau memberi tahu bila tulisannya
   berbeda. Nama yang belum ada menjadi Fitur baru di Belum Masuk Fase dengan kode ID barisnya;
   baris lain dengan nama yang sama memakai Fitur itu. Phase tetap hanya label. Unduhan memakai kolom
   yang sama ditambah Kode Fitur, sehingga mengimpor unduhan kembali tidak mengubah apa pun.
6. **Ditahan Dulu.** Impor skenario dan masalah yang menyebut Fitur yang belum tercatat menahan
   barisnya (`FEATURE_NOT_RECORDED`). Pratinjau mendaftar Fitur itu dengan tombol "Catat di
   Pengembangan"; setelah dicatat, berkas diperiksa lagi dan baris yang ditahan ikut masuk. Salah
   ketik tidak pernah menjadi Fitur baru. Saran Fitur per sheet memakai Fitur yang sudah tercatat
   bila nama sheet cocok; berkas CSV atau JSON dan sheet bernama "Sheet1" tidak diberi saran, dan
   Fitur yang ditahan dari sheet bernama memakai nama sheet itu sebagai usulan nama.
7. **Beranda publik.** Bagian Progres Pengembangan tampil sebelum Ringkasan Semua UAT, hanya untuk
   Fitur yang saklar "Tampilkan di Publik"-nya menyala (bawaan mati; ada Tampilkan Semua dan
   Sembunyikan Semua). Yang tampil hanya nama, Fase (label Phase), Tahap (Daftar Tunggu, Dalam
   Pengembangan, Sudah Rilis), dan Target Selesai; tidak pernah persentase, Product Owner, prioritas,
   atau tindak lanjut. Saklar tidak aktif untuk Fitur yang belum punya baris. Ruang kerja punya
   tombol "Lihat Halaman Publik" di bawah menu kiri, yang membuka tab baru.
8. **Hak akses.** Semua anggota proyek membaca Pengembangan; Admin dan QA Lead mencatat Fitur,
   mengubah baris, mengimpor, dan memilih yang tampil di publik.
9. **Data v1.10.0** dipindahkan otomatis oleh migrasi 0023 dengan aturan yang sama seperti impor:
   Fitur satu-satunya yang dulu dihubungkan, lalu Fitur dengan nama yang sama (yang paling lama),
   lalu satu Fitur baru per nama dengan kode dan nama dari baris pertamanya. Tidak ada yang dihapus.

_One Fitur, one record: each workbook row is progress of one Fitur, newest first, and QA %/UAT %
come from that Fitur's scenarios. The menu lists every Fitur in Phase folders and opens the same
Fitur page as a Fase does. A Fase only takes recorded Fitur; taking a Fitur out of a Fase never
deletes it, and only an unused Fitur can be deleted, in Pengembangan. The workbook import matches by
code, own row, then name, and records unknown names as new Fitur; other imports hold rows of an
unrecorded Fitur until someone records it. The public home page shows only switched-on Fitur with
name, Phase, stage and target. Every member reads; leads change. Migration 0023 moves the v1.10.0
rows by the same rules and deletes nothing._

## Akibat / Consequences

- Migrasi `0023_development_features.sql` menambah dua kolom dan memasangkan baris lama ke Fitur;
  tes integrasi menjalankannya dua kali pada data bentuk v1.10.0.
- Pengembangan menjadi satu-satunya tempat mencatat Fitur baru. Impor tidak pernah membuat Fitur
  tanpa terlihat; hanya impor workbook yang mencatat Fitur baru, dan pratinjaunya menyebut setiap
  Fitur itu.
- Dialog tidak pernah bertumpuk: dialog "Catat" menggantikan dialog impor atau dialog Masukkan
  Fitur, lalu dialog semula kembali.
- Tabel `dev_item_features` tetap ada sebagai catatan v1.10.0 dan tidak dipakai lagi.
- Gambar Panduan untuk Pengembangan dibuat ulang dengan `npm run guide:screenshots`.
