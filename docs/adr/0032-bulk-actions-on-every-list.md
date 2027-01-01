# ADR 0032: Aksi Massal di Setiap Daftar / Bulk Actions on Every List

- Status: Diterima / Accepted (v1.13.0, 2027-01-01). Memperluas ADR 0013 (aksi massal skenario dan
  masalah) dan ADR 0028 (tambah, ubah, hapus di setiap item) / Extends ADR 0013 and ADR 0028.

## Konteks / Context

Pemilik bertanya kenapa website belum punya sistem bulk untuk CRUD dan memintanya di semua daftar.
Dari 18 daftar, hanya Bug Reporting, Skenario Uji, dan Skenario di dalam UAT yang punya kotak
centang; Hapus Sekaligus belum ada di mana pun, dan cara banyak sekaligus yang ada (keluarkan
skenario dari UAT, Buat Banyak meja) berupa perulangan di browser. Putaran Fitur dengan pratinjau
layar menghasilkan tiga keputusan Pemilik (`docs/ai/DECISIONS.md`, 2027-01-01).
_The owner asked for bulk add, edit and delete on every list. Only three lists had checkboxes, none
could delete many at once, and the two existing many-at-once actions looped in the browser. The
Feature round gave three owner decisions._

## Keputusan / Decision

1. **Satu bentuk di setiap daftar:** kotak centang per baris atau kartu yang selalu tampil, Pilih
   Semua di Halaman Ini, Pilih Semua Hasil Saringan, dan bilah yang menyebut jumlah terpilih
   dengan Ubah Sekaligus, Hapus Sekaligus, dan Batal Pilih. Di layar sempit bilahnya menempel di
   bawah layar. Jumlah terpilih diumumkan ke pembaca layar.
   _One shape everywhere: always-visible checkboxes, select the page or every filtered result, and
   one bar with the count, Edit Selected, Delete Selected and Clear Selection, pinned to the
   bottom on narrow screens; the count is announced._
2. **Hapus Sekaligus memakai fungsi hapus satu per satu.** Server memanggil fungsi yang sama
   dengan tombol Hapus setiap item, sehingga aturannya tidak mungkin berbeda: skenario yang sudah
   diuji diarsipkan beserta hasilnya, isi Fase dipindah ke Fase tujuan, Fitur yang masih dipakai
   ditolak, meja yang sudah menjawab ditolak. Item yang ditolak dilewati dan disebut alasannya;
   yang lain tetap diproses.
   _Delete Selected calls each item's own delete function, so the rules cannot differ; refused
   items are skipped with their reason, the rest go ahead._
3. **Dialog menyebut akibatnya lebih dulu, dari server.** Dialog meminta pratinjau (`dry_run`):
   server menjalankan penghapusan yang sebenarnya di dalam transaksi lalu membatalkannya, dan
   mengirim jumlah per akibat (dihapus, diarsipkan, dilewati, hasil yang dipindah, dan
   seterusnya). Angka di dialog sama dengan yang nanti terjadi. Proyek dan Akun meminta Super
   Admin mengetik jumlahnya.
   _The dialog names the consequences first, computed by the server running the real delete in a
   transaction it rolls back; projects and accounts need the count typed._
4. **Server:** `POST /projects/:code/bulk/:kind/(delete|update|create)` dan
   `POST /admin/bulk/:kind/...` untuk Proyek dan Akun. Satu transaksi per permintaan, satu
   `SAVEPOINT` per item: item yang ditolak dikembalikan sendiri, item lain tersimpan. Izin
   diperiksa per item, paling banyak 200 item per permintaan (`BULK_MAX`), dan setiap item
   tercatat di Log Aktivitas lewat fungsi yang sama dengan hapus satu per satu. Pilihan lebih dari
   200 dikirim bertahap oleh browser dengan penunjuk kemajuan. Berkas di disk (hapus proyek, impor
   yang dibatalkan) baru dibersihkan setelah transaksi tersimpan.
   _One transaction per request with one savepoint per item; per-item permissions, at most 200
   items per request, the browser sends larger selections in steps; files on disk are cleaned only
   after commit._
5. **Tambah Sekaligus** untuk Anggota Proyek, Fase, UAT, Proyek, dan Kelompok Skenario: tab Banyak
   Sekaligus di dialog Tambah. Baris ditempel langsung dari Excel atau diunggah dari templat
   (XLSX/CSV, dibaca di browser). Pratinjau per baris dari server (`dry_run`) tampil sebelum
   ditambahkan. Daftar lain sudah punya impor atau Buat Banyak. UAT yang ditambahkan tanpa Kode
   Fitur mendapat semua folder Fitur di Fase-nya: Fitur yang punya skenario di Fase itu dan Fitur
   yang sudah dimasukkan ke Fase itu.
   _Add Many: paste rows from Excel or upload the template, read in the browser, then a per-row
   preview from the server before anything is added. A UAT added without feature codes gets every
   feature folder of its phase._
6. **Kata kerjanya sama dengan tombol satu per satu.** Yang hanya dilepas dari tempatnya memakai
   Keluarkan (Anggota, Peserta, Skenario di UAT, Folder Fitur di Fase): tidak ada yang hilang,
   jadi dialognya tidak menyebut "tidak bisa dikembalikan". Laporan Publik memakai Buang, seperti
   tombol Buang Laporan. Daftar lain memakai Hapus. Judul dialog menyebut asalnya, misalnya
   "Keluarkan 2 Folder Fitur dari Fase 1?", dan pilihan di bilah memakai label tombol satu per satu
   (Belum Masuk Kelompok, Nonaktifkan, Aktifkan Lagi).
   _Verbs follow each item's own button: Keluarkan (remove) where nothing is lost, Buang (discard)
   for public reports, Hapus (delete) elsewhere; titles name where items leave from, and the bar's
   choices use the single buttons' labels._
7. **Perubahan yang memutus akses ditanyakan dulu**, dengan kata-kata dialog satu per satu:
   Arsipkan Proyek, Nonaktifkan Akun, ganti Peran di Situs (dengan penjelasan perannya), serta
   Nonaktifkan dan Aktifkan Lagi Kartu Meja.
   _Changes that cut access ask first, in the single dialogs' words._
8. **Akun sendiri tidak ikut diubah.** Server dan mode demo melewati akun Super Admin yang sedang
   masuk bila pilihan menonaktifkan akun atau mengganti perannya, dengan alasan "akun Anda
   sendiri", seperti saat menghapus. Akun Super Admin tetap dan Super Admin aktif terakhir juga
   dilewati, masing-masing dengan alasannya.
   _The signed-in account is skipped when a selection would switch it off or change its role, as in
   a delete; the permanent Super Admin and the last active one are skipped with their own reasons._

### Daftar dan Aksinya / The Lists and Their Actions

| Daftar / List                                 | Ubah Sekaligus / Edit Selected                                                                                             | Hapus Sekaligus / Delete Selected                                                           | Tambah / Add                               |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Proyek (Semua Proyek, Administrasi)           | Arsip: Arsipkan (ditanya dulu), Aktifkan Lagi                                                                              | Super Admin, ketik jumlahnya                                                                | Banyak Sekaligus                           |
| Pengguna                                      | Peran di Situs (ditanya dulu); Akun: Nonaktifkan (ditanya dulu), Aktifkan; akun sendiri dilewati                           | Super Admin, ketik jumlahnya; akun yang pernah bekerja dinonaktifkan; akun sendiri dilewati | Impor Akun                                 |
| Anggota Proyek                                | - (satu tugas per anggota, ADR 0019)                                                                                       | Keluarkan                                                                                   | Banyak Sekaligus                           |
| Semua Fitur                                   | Halaman Publik: Tampilkan, Sembunyikan                                                                                     | Hapus Fitur (masalahnya dipindah)                                                           | Impor Workbook Pengembangan                |
| Baris Progres (halaman Fitur di Pengembangan) | -                                                                                                                          | Hapus                                                                                       | Impor Workbook Pengembangan                |
| Semua Fase                                    | Status                                                                                                                     | Hapus, isinya dipindah ke Fase tujuan                                                       | Banyak Sekaligus                           |
| Folder Fitur di Fase                          | Salin ke Fase, Pindahkan ke Fase                                                                                           | Keluarkan dari Fase; Fitur di Belum Masuk Fase dilewati                                     | Masukkan Fitur                             |
| Skenario Uji                                  | Tandai Siap, Jadikan Draf, Pindahkan ke Fitur, Ubah Prioritas, Gabungkan (Duplikat), Arsipkan; Salin dan Pindahkan ke Fase | Hapus; yang sudah diuji diarsipkan                                                          | Impor Skenario                             |
| Semua UAT                                     | Status                                                                                                                     | Hapus; hasil pindah ke Tanpa UAT                                                            | Banyak Sekaligus                           |
| Peserta UAT                                   | Kelompok                                                                                                                   | Keluarkan                                                                                   | Tambah Peserta, Impor Peserta dan Kelompok |
| Meja                                          | Kartu: Nonaktifkan, Aktifkan Lagi (keduanya ditanya dulu)                                                                  | Hapus; meja yang sudah menjawab dilewati                                                    | Buat Beberapa Meja                         |
| Skenario di UAT                               | Tugaskan                                                                                                                   | Keluarkan dari UAT; yang sudah punya hasil uji dilewati                                     | Tambah Skenario Uji                        |
| Percobaan                                     | -                                                                                                                          | Hapus; percobaan di UAT yang terkunci dilewati                                              | Impor Hasil Uji                            |
| Bug Reporting                                 | Status, Tingkat Dampak, Prioritas, Fitur, Fase, Penanggung Jawab                                                           | Hapus                                                                                       | Impor Masalah                              |
| Laporan Publik                                | -                                                                                                                          | Buang                                                                                       | -                                          |
| Foto & Bukti                                  | -                                                                                                                          | Hapus; yang masih dipakai dilewati                                                          | Unggah File                                |
| Kelompok Skenario                             | -                                                                                                                          | Hapus                                                                                       | Banyak Sekaligus                           |
| Riwayat Impor                                 | -                                                                                                                          | Hapus; impor yang sudah diterapkan dilewati                                                 | -                                          |
| Komentar                                      | -                                                                                                                          | Hapus (penulisnya atau Admin)                                                               | -                                          |

Tautan pendek tidak punya daftar sendiri; tautan dibuat dan dihapus bersama UAT atau mejanya.
_Short links have no list of their own; they come and go with their UAT or table._

## Akibat / Consequences

- Tidak ada migrasi: aksi massal hanya memanggil aturan yang sudah ada.
  _No migration: bulk actions only call rules that already exist._
- Fungsi hapus yang sebelumnya tertulis langsung di route (anggota, kelompok skenario, baris
  progres, peserta, meja, skenario di UAT, berkas, impor, komentar) dipindah ke `apps/api/src/removal/`
  dan dipakai oleh route satu per satu maupun aksi massal.
  _Delete code that lived inside routes moves to removal/ and serves both paths._
- Hapus permanen tetap tidak bisa dibatalkan; tidak ada tong sampah baru. Bukti tetap aman karena
  aturan arsip per item (ADR 0028).
  _Permanent deletes still cannot be undone; no new trash; evidence stays safe through the
  per-item archive rules._
