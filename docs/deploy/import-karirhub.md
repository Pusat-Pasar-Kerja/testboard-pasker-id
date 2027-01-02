# Panduan hapus dan impor ulang data Karirhub

Panduan ini untuk Super Admin. Urutannya menggantikan impor bertahap lama lewat Impor dari Excel:
data Karirhub dihapus bersama proyeknya, lalu diisi lagi dari empat berkas dalam format TestBoard
sendiri. Pilihan datanya tercatat di `docs/ai/DECISIONS.md` (31 Desember 2026 dan 1 Januari 2027).

Keempat berkas dibuat dari workbook asli di komputer Pemilik dan tidak pernah masuk repo. Letaknya
di samping folder aplikasi, di `Data Karirhub/3 Siap Impor/`, bersama langkah untuk Pemilik
(`0 Baca Dulu - Langkah Hapus dan Impor.txt`). Skrip pembuatnya `Data Karirhub/Skrip/build_import.py`.

Datanya sudah dibersihkan (1 Januari 2027): satu baris progres per Fitur, tidak ada dua skenario
berjudul sama dalam satu Fitur, laporan masalah yang sama digabung, serta aduan pengguna berdiri
sendiri tanpa Fase dan hanya dikaitkan ke Fitur bila namanya jelas sama.

Urutan ini sudah dicoba lengkap dengan database lokal sementara (1 Januari 2027): semua berkas
masuk tanpa baris bermasalah, impor ulang tidak mengubah apa pun, dan Hapus Proyek sesudahnya
bersih. Hapus Proyek untuk proyek yang punya kelompok skenario dari impor Excel versi awal baru
berhasil sejak v1.12.2; Karirhub di live sudah dihapus dengan versi itu.

**Sudah dijalankan di live (2 Januari 2027, v1.13.0).** Keempat berkas masuk tanpa baris bermasalah,
dan jumlahnya sama dengan tabel di bagian 2: 20 Fitur, 903 skenario, 90 hasil uji dengan 125 berkas,
serta 74 masalah dengan 78 berkas. Panduan ini disimpan untuk mengulanginya bila perlu.

## 0. Sebelum mulai

1. Server sudah v1.12.2 atau lebih baru (`./update.sh`). Sejak v1.12.1, Terapkan yang lebih dari
   20 detik dilanjutkan di server, jadi tidak terpotong batas waktu server di depan Apache. Sejak
   v1.12.2, Hapus Proyek berhasil untuk proyek yang punya kelompok skenario terhubung ke Fitur.
2. Masuk sebagai Super Admin. Catat Kode Proyek, Nama Proyek, daftar anggotanya, dan sakelar publik
   yang menyala, karena semuanya ikut terhapus.
3. Backup di VPS:
   `cd /opt/lampp/htdocs/paskerid/public/testboard && bash ops/testboard.sh backup sebelum-reset`.
   Baris terakhirnya adalah folder backup; catat untuk `bash ops/testboard.sh restore <folder> --production`.

## 1. Hapus dan buat lagi

1. **Beranda Proyek > Hapus Proyek**, ketik Kode Proyek, lalu **Hapus Proyek**. Ikut terhapus:
   Fase, Fitur, skenario, UAT, hasil uji, masalah, anggota, berkas bukti, tautan pendek, kartu meja,
   dan pengaturan proyek. Akun pengguna tetap ada, kecuali akun meja UAT. Bila yang muncul "Terjadi
   kesalahan. Silakan coba lagi.", muat ulang Semua Proyek. Bila proyeknya sudah tidak ada,
   penghapusannya selesai. Bila masih ada, penghapusannya dibatalkan seluruhnya dan tidak ada data
   yang hilang; berhenti di sini. Sebab galatnya tercatat di log API server
   (`/home/testboard/testboard-data/logs/api.log`, baris `unhandled error`).
2. **Semua Proyek > Buat Proyek** dengan kode dan nama yang sama, lalu **Anggota > Tambah Anggota**
   untuk setiap anggota, atau **Banyak Sekaligus** (sejak v1.13.0) dengan satu email per baris.
   Setiap anggota otomatis menjadi Pengguna. Admin dan Super Admin bisa membuka semua proyek tanpa
   ditambahkan.

## 2. Impor

| Langkah | Tempat                                                    | Berkas                         | Pratinjau                 | Hasil                                                                                     |
| ------- | --------------------------------------------------------- | ------------------------------ | ------------------------- | ----------------------------------------------------------------------------------------- |
| 1       | Semua Fitur > Unduh / Impor > Impor Workbook Pengembangan | `1 Workbook Pengembangan.xlsx` | Ditambah 20               | 20 Fitur, satu baris progres per Fitur                                                    |
| 2       | Semua Fase > Fase Baru (tiga kali)                        | -                              | -                         | `Fase 1`/`FASE-1` Selesai, `Fase 2`/`FASE-2` Berjalan, `Fase 3`/`FASE-3` Direncanakan     |
| 3       | Folder setiap Fase > Masukkan Fitur                       | -                              | -                         | Fase 1: KH-DEV-001 sampai 004; Fase 2: 007 sampai 018; Fase 3: 019 sampai 022             |
| 4       | Semua Skenario > Unduh / Impor > Impor Skenario           | `2 Skenario Semua Fase.zip`    | Ditambah 903, 32 dari ZIP | Fase 1: 162, Fase 2: 595, Fase 3: 146, semua Siap Diuji                                   |
| 5       | Semua Skenario > Unduh / Impor > Impor Hasil Uji          | `3 Hasil UAT Fase 1.zip`       | Ditambah 90, 125 dari ZIP | 1 UAT Selesai di Fase 1: 65 Sesuai, 25 Tidak Sesuai                                       |
| 6       | Bug Reporting > Unduh / Impor > Impor Masalah             | `4 Masalah Bug Reporting.zip`  | Ditambah 74, 78 dari ZIP  | 50 Baru Dilaporkan, 24 Selesai; 23 temuan di Fase 1, 51 aduan tanpa Fase (4 dengan Fitur) |

- Langkah 4: biarkan **Skenario Baru Masuk ke** berisi **Fase Sesuai Kolom Fase di Berkas**. Kolom
  Fase di berkas dicocokkan dengan Nama Fase atau Kode Singkat, jadi namanya harus `Fase 1`,
  `Fase 2`, dan `Fase 3` (atau kodenya `FASE-1` sampai `FASE-3`).
- Langkah 5: **Simpan Hasil sebagai > UAT Baru: Untuk Data Acara Lama**, Nama UAT Baru
  `UAT Fase 1 (30–31 Juli 2026)`. Berkas ini hanya diterapkan sekali, karena setiap impor UAT Baru
  membuat UAT yang baru.
- Langkah 4 sampai 6 butuh 1 sampai 4 menit per berkas di laptop. Setelah 20 detik, jendela impor
  menampilkan "Menerapkan ... dari ... Baris" sampai **Impor Selesai**.

## Bila ada yang salah

- Sebelum **Terapkan**, impor bisa dibatalkan tanpa mengubah data. Bila pratinjau berbeda dari tabel
  di atas, batalkan dulu.
- "Impor lain di proyek ini masih berjalan": satu proyek menjalankan satu impor pada satu waktu.
  Tunggu sampai selesai, lalu **Periksa Berkas** lagi.
- Browser tertutup saat impor berjalan: impornya tetap selesai di server; lihat jumlahnya setelah
  beberapa menit. Setiap impor tercatat di **Log Aktivitas**. Bila jumlahnya masih kurang, berkas
  skenario atau masalah boleh diperiksa lagi: yang sudah masuk tertulis **Tidak Berubah**, dan
  gambar yang sudah ada tidak ditambahkan lagi. Berkas hasil UAT jangan diterapkan lagi.
- Berkas 18 MB diterima server depan (2 Januari 2027). Bila **Periksa Berkas** ditolak karena
  ukurannya, batas unggahan di server depan sudah berubah; berhenti di langkah itu.
- Salah langkah yang besar: hapus proyeknya lagi dan ulangi dari bagian 1, atau pulihkan backup.
