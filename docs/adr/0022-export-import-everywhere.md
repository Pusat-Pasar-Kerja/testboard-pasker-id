# ADR 0022 - Ekspor dan impor di semua fitur

- **Status:** Diterima (v1.4.0, tanpa migration)
- **Pemutus:** Pemilik proyek, 2 Desember 2026
- **Terkait:** ADR 0009 (impor skenario lama), ADR 0013 (impor bug), ADR 0019 (Fase › Fitur › Skenario, UAT), ADR 0021 (hasil tanpa UAT)

## Latar

Pemilik meminta ekspor dan impor di semua fitur: skenario per Fase dan Fitur, hasil uji beserta bukti, Bug Reporting, UAT, dan akun. Sebelumnya ekspor hanya ada di halaman Laporan (tanpa foto), dan impor hanya untuk pustaka skenario dan bug dari tracker lama, lewat penuntun yang dibuat untuk workbook lama.

Pilihan Pemilik:

- Excel untuk data, ZIP bila ada foto atau dokumen;
- impor menambah yang baru dan memperbarui yang kodenya sama, selalu dengan pratinjau dulu;
- "Unduh semua" satu ZIP per proyek;
- akun hanya untuk Super Admin, tanpa kata sandi;
- berkas unduhan memuat email utuh, dengan catatan bahwa isinya data pribadi;
- setiap foto punya link ke TestBoard di Excel, dan link itu dipakai ulang saat diimpor;
- hasil uji yang diimpor masuk "Tanpa UAT" (bawaan) atau UAT baru, dipilih saat impor;
- impor UAT berisi peserta, kelompok dengan nomor meja, dan fitur yang ditugaskan.

## Keputusan

1. **Satu pola di setiap halaman.** Daftar skenario (Fase, Fitur, semua skenario), Hasil, Bug Reporting, UAT, dan Pengguna punya tombol **Unduh** (Excel, atau Excel + berkas dalam ZIP) dan **Impor**. Impor selalu: pilih berkas, lihat pratinjau (ditambah, diperbarui, dilewati, bermasalah), lalu **Terapkan**.
2. **Format yang bisa dibaca orang dan diimpor ulang.** Judul kolom memakai bahasa antarmuka pengunduh (Indonesia atau Inggris), dan pembaca impor mengenali keduanya, juga label status, prioritas, dan jenis. Kolom yang hanya informasi (versi, hasil terakhir, waktu diperbarui) diabaikan saat impor.
3. **Link berkas.** Setiap berkas punya link `…/projects/<kode>/berkas/<id>`: halaman yang menampilkan berkas itu kepada anggota proyek yang sudah masuk. Kolom "Link bukti" berisi satu link per baris. Saat impor, link berkas milik proyek yang sama ditautkan ulang tanpa diunggah lagi. Pada ZIP, kolom "Berkas bukti" berisi lokasi berkas di dalam ZIP, sehingga ZIP bisa diimpor ke proyek lain.
4. **Impor memakai alur yang sudah ada.** Skenario, bug, dan hasil memakai antrean impor yang ada (unggah, atur, pratinjau, terapkan, riwayat di menu Impor). Untuk berkas dari TestBoard, pengaturan diisi otomatis, sehingga Admin cukup memeriksa pratinjau. Workbook lama tetap bisa dibuka lewat penuntun lengkap.
   - **Skenario:** Fase tujuan dipilih saat impor (atau dari kolom Fase); kode yang sama diperbarui sebagai revisi baru; fitur yang belum ada dibuat.
   - **Bug:** kode masalah yang sama memperbarui judul, isi, dampak, prioritas, dan status (lewat alur status yang sah); kode baru membuat masalah baru.
   - **Hasil:** setiap baris menjadi satu percobaan baru di "Tanpa UAT" atau di satu UAT baru. Percobaan yang sudah ada (skenario, waktu, hasil, dan pelapor sama) dilewati, sehingga berkas yang sama aman diimpor dua kali.
5. **UAT dan akun** memakai pratinjau dan terapkan langsung (berkasnya kecil): peserta dicocokkan berdasarkan email lalu nama, kelompok berdasarkan nomor meja lalu nama. Impor tidak pernah menghapus peserta, kelompok, atau akun. Kode kartu meja tidak pernah ikut diunduh. Akun: hanya peran Admin dan Pengguna; Super Admin diatur manual; akun baru belum aktif dan diaktifkan dengan tautan dari Super Admin.
6. **Unduh semua** (Admin proyek): satu ZIP berisi Skenario, Hasil, Masalah, setiap UAT, serta folder bukti, dokumen acuan, dan lampiran masalah. ZIP dikirim sambil disusun (streaming), sehingga server tidak menampung seluruh isinya di memori.
7. **Tercatat.** Setiap unduhan dan impor tercatat di log aktivitas proyek (atau log situs untuk akun).

## Akibat

- Tidak ada migration: target impor `RESULTS` dan format `ZIP` muat di kolom yang ada.
- Ekspor di halaman Laporan tetap ada untuk ringkasan per UAT; istilahnya diselaraskan ("UAT", bukan "lembar uji").
