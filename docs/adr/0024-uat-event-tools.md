# ADR 0024 - Alat acara UAT: tautan pendek, Berita Acara, Daftar hadir

- **Status:** Diterima (v1.5.0, migration `0019`)
- **Pemutus:** Pemilik proyek, 2 Desember 2026
- **Terkait:** ADR 0016 (Mode Workshop), ADR 0019 (UAT dan halaman publik), ADR 0022 (unduh dan impor)

## Latar

UAT dipakai untuk acara uji bersama. Pemilik meminta tiga alat untuk acara itu: tautan UAT yang enak dibagikan (gambar pratinjau sendiri, QR, dan tautan pendek), Berita Acara UAT dengan penanda tangan yang diketik Admin per UAT, dan Daftar hadir (tanpa sertifikat).

## Keputusan

1. **Tautan pendek per UAT:** `…/testboard/u/<kode>`. Kode 6 huruf dan angka (tanpa huruf yang mirip angka) dibuat sekali saat Admin membuka "Bagikan", dan tidak berubah. Apache meneruskan `u/<kode>` ke API, yang menjawab halaman kecil berisi tag pratinjau (judul UAT, Fase, periode, gambar) lalu langsung membuka halaman publik UAT. Bila aturan Apache belum terpasang, aplikasi web juga mengenali `/u/<kode>`.
2. **Gambar pratinjau per UAT:** JPEG 1200 × 630 dibuat di browser Admin (kanvas, huruf Inter, warna TestBoard), lalu disimpan di server. Server hanya menerima JPEG dengan ukuran itu, membuang metadatanya, dan menyajikannya hanya bila UAT sedang dibuka untuk umum. Tanpa gambar sendiri, pratinjau memakai gambar situs.
3. **QR** tautan pendek dibuat di browser dan bisa diunduh sebagai PNG untuk poster dan meja.
4. **Berita Acara UAT:** halaman siap cetak (A4) dengan isi yang dihitung dari data UAT (fitur, peserta, kelompok, hasil per fitur, masalah per tingkat dampak) dan isian Admin per UAT: nomor, tempat, tanggal, kesimpulan, catatan, kop (tampil atau tidak, untuk kertas berkop), dan penanda tangan (peran, nama, jabatan, NIP). Tanggal ditulis lengkap dengan hari dan terbilang, seperti berita acara resmi.
5. **Daftar hadir:** halaman siap cetak berisi peserta UAT per kelompok (nomor meja), kolom unit kerja dan tanda tangan, ditambah baris kosong untuk peserta yang datang tanpa terdaftar. Tidak ada sertifikat.

## Akibat

- Migration `0019` hanya menambah kolom di `test_runs`: `share_code` (unik), `share_image_file_id`, dan `minutes_json`. Aman dijalankan ulang.
- `.htaccess` mendapat satu aturan untuk `u/<kode>`; ikut terpasang lewat `update.sh`.
