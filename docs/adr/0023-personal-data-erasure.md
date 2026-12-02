# ADR 0023 - Menghapus data pribadi atas permintaan pemiliknya

- **Status:** Diterima (v1.4.0, tanpa migration)
- **Pemutus:** Pemilik proyek, 2 Desember 2026
- **Terkait:** ADR 0021 (pelapor dan email peserta meja), Kebijakan Privasi (`/privasi`)

## Latar

UU Nomor 27 Tahun 2022 memberi pemilik data hak meminta pemrosesan dihentikan dan datanya dihapus (Pasal 8, 43), dan pengendali wajib memberi tahu setelah data dihapus (Pasal 45). Kebijakan Privasi TestBoard menjanjikan permintaan itu ditanggapi. Pemilik memutuskan alatnya dibuat di v1.4.0.

## Keputusan

1. **Halaman Super Admin "Data pribadi".** Super Admin memasukkan email orang yang meminta, lalu melihat apa saja yang tersimpan: akun, hasil uji sebagai pelapor, email yang diketik di meja, laporan masalah dari publik atau meja, permintaan pemulihan akun, dan jumlah catatan log aktivitas yang menyebut email itu.
2. **Hapus berarti disamarkan, bukan menghapus pekerjaan.** Hasil uji, masalah, dan riwayatnya tetap ada karena itu data proyek, tetapi orangnya tidak lagi bisa dikenali:
   - nama pelapor menjadi "Data dihapus" dan emailnya dikosongkan;
   - email yang diketik di meja dikosongkan;
   - nama dan kontak pelapor masalah dikosongkan;
   - permintaan pemulihan akun dari email itu dihapus;
   - di log aktivitas, email itu diganti bentuk samarannya;
   - bila ada akun: akun dinonaktifkan, nama menjadi "Akun dihapus", email diganti alamat yang tidak bisa dipakai, kata sandi dan sesi dihapus, dan peran situs dicabut. Super Admin permanen tidak bisa dihapus lewat alat ini.
3. **Satu transaksi, satu konfirmasi.** Penghapusan berjalan dalam satu transaksi setelah konfirmasi yang menyebut bahwa tindakan ini tidak bisa dibatalkan. Log aktivitas mencatat siapa yang menghapus, kapan, dan jumlah data per jenis, tanpa menyimpan email itu sendiri.
4. **Pemberitahuan** kepada pemiliknya dilakukan oleh tim (halaman menampilkan ringkasan yang bisa disalin), karena TestBoard tidak mengirim email.

## Akibat

- Tidak ada migration.
- Nama yang hanya diketik tanpa email (misalnya peserta meja tanpa email) dicari dengan nama dan dihapus dari daftar peserta oleh Admin UAT seperti biasa.
