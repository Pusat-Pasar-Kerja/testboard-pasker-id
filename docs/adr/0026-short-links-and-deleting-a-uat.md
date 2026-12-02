# ADR 0026: Short Links for Everything Shared, Deleting a UAT

- Status: Diterima / Accepted (v1.7.0, 2026-12-02)

## Konteks / Context

Pemilik meminta: "SEMUA LINK yang di-share, baik itu UAT ataupun QR ataupun APAPUN itu harus
versi shortened ... yang paling short", dan bertanya kenapa UAT tidak bisa dihapus. Hasil uji
dibuat tidak bisa dihapus (riwayat uji dijaga database), jadi menghapus UAT perlu keputusan
tentang hasilnya.
_The owner asked for every shared link to be as short as possible, and for UATs to be deletable.
Results are protected by the database, so deleting a UAT needed a decision about them._

## Keputusan / Decision

1. **Tautan pendek** `<situs>/testboard/K7QM` (pilihan Pemilik): 4 karakter dari huruf besar tanpa
   I, L, O dan angka 2-9, selalu ada angka, sehingga tidak pernah sama dengan halaman situs dan
   tidak membentuk kata. Huruf kecil juga diterima. Satu tabel `short_links` (migrasi 0020)
   menyimpan kode untuk UAT, Bug Reporting, kartu meja, dan berkas; kode dibuat saat pertama
   diminta dan tidak pernah berubah.
2. **Apache** meneruskan bentuk huruf besar ke API (`/api/v1/public/s/<kode>`), yang menjawab
   halaman pratinjau (og) untuk UAT dan Bug Reporting, atau langsung meneruskan ke tujuan.
   Bentuk lain dibuka oleh situs, yang bertanya ke `/target`. Kode yang salah terus-menerus dari
   satu alamat diperlambat (429).
3. **Kartu meja**: tautan terikat ke kode kartu saat dicetak. Kode baru, kartu diblokir, atau masa
   berlaku habis membuat tautan lama berhenti ("Kartu Ini Tidak Berlaku Lagi").
4. **Tautan rahasia** (aktivasi, reset): kode 10 karakter (sekitar 2^49 kemungkinan) setelah `#`,
   `<situs>/testboard/#K7QMX2P9AB`, sehingga tidak pernah terkirim ke server atau tercatat di log.
   Yang disimpan hanya hash-nya, seperti token lama.
5. **Link berkas** di unduhan Excel/ZIP memakai tautan pendek; impor mengenali bentuk pendek dan
   panjang. Tautan lama (`/u/<6>`, `/meja#<kode>`, `/projects/<kode>/berkas/<id>`) tetap berlaku.
6. **Alamat dasar** bisa diganti Super Admin di Pengaturan (`site.short_link_base`), bila tim IT
   menyiapkan domain yang lebih pendek yang mengarah ke situs ini.
7. **Hapus UAT** (pilihan Pemilik, Admin dan Super Admin): UAT dihapus; setiap hasil uji pindah ke
   run "Tanpa UAT" Fase skenarionya (ADR 0021). Bila skenario sudah punya hasil di sana, nomor
   percobaan yang dipindah melanjutkan nomor terakhir. Masalah tetap ada. Kelompok yang belum
   pernah menjawab ikut terhapus bersama akunnya; yang sudah menjawab disimpan (namanya tetap
   tercatat sebagai penguji) tetapi kartunya dinonaktifkan. Tautan UAT dan kartunya dihapus.

## Akibat / Consequences

- Hasil yang dipindah memakai salinan skenario versi terbaru bila skenario itu sudah punya hasil
  "Tanpa UAT"; versi yang diuji saat UAT tidak lagi tercatat terpisah.
- Untuk domain pendek, tim IT perlu mengarahkan domain itu ke situs ini dengan aturan yang sama
  seperti `.htaccess`.
