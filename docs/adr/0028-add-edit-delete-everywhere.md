# ADR 0028: Add, Edit and Delete on Every Item's Own Page

- Status: Diterima / Accepted (v1.9.0, 2026-12-02)

## Konteks / Context

Pemilik menemukan bahwa Fitur tidak bisa diubah dari halamannya sendiri, dan meminta: "semua hal,
skenario-fase-fitur-bug reporting-UAT dan semua hal yang ada di website itu wajib ada CRUD-nya ...
termasuk akun dan anggotanya, baik anggota di dalam proyek maupun yang ada di UAT (kelompok dan
peserta)". Ubah Fitur hanya ada di Pengaturan Proyek, yang menurut Pemilik aneh dan sulit dirujuk.
Pemilik juga bertanya asal fitur "Aduan user (Phase 1)" yang tidak tampil di folder Fase mana pun.
Keputusan rinci diserahkan kepada developer ("sesuaikan dengan UX yang paling benar, lalu
laporkan").
_The owner asked for add, edit and delete on every item, on its own page, and asked where the
feature "Aduan user (Phase 1)" came from. The details were left to the developer._

## Keputusan / Decision

1. **Ubah dan Hapus ada di halaman item itu sendiri**, dengan tombol yang sama di tempat yang sama
   (kepala halaman): Fase, Fitur, Skenario, Masalah, UAT, Proyek. Item tanpa halaman sendiri
   (anggota proyek, peserta dan kelompok UAT, akun, kelompok skenario, komentar, hasil uji)
   punya Ubah dan Hapus di barisnya. Fitur tidak lagi diatur di Pengaturan Proyek.
2. **Bukti tidak pernah hilang diam-diam:**
   - Skenario yang belum pernah diuji dihapus permanen. Skenario yang sudah punya hasil uji
     diarsipkan bersama hasilnya, dan dialog Hapus menjelaskannya.
   - Fase yang berisi sesuatu memindahkan isinya dulu (skenario, folder fitur, UAT dengan
     kelompoknya, masalah, hasil tanpa UAT) ke Fase lain atau ke "Belum Masuk Fase", lalu dihapus.
     UAT selalu butuh Fase, jadi Fase yang punya UAT butuh Fase tujuan.
   - Fitur dihapus dari satu Fase atau dari semua Fase. Skenario yang belum diuji dihapus, yang
     sudah diuji diarsipkan, sehingga laporan UAT tidak berubah. Bila fitur tidak dipakai lagi di
     mana pun, fiturnya ikut hilang dan masalahnya dipindah ke fitur lain atau menjadi tanpa fitur.
   - Hasil uji bisa dihapus oleh Admin (mis. tercatat di skenario yang salah); percobaan sesudahnya
     naik satu nomor, dan log aktivitas mencatatnya. Hasil di UAT yang dikunci tidak bisa dihapus.
     Hasil tidak diubah di tempat: koreksi dicatat sebagai percobaan baru, supaya yang pernah
     tercatat tidak berubah diam-diam.
   - Akun yang belum pernah bekerja dihapus seluruhnya. Akun yang sudah bekerja tetap menyimpan
     namanya pada pekerjaan itu, tetapi dikeluarkan dari semua proyek dan UAT, tidak bisa masuk
     lagi, emailnya bebas dipakai akun baru, dan hilang dari daftar akun (migrasi 0021).
   - Proyek dihapus Super Admin setelah kodenya diketik ulang; Arsipkan tetap tersedia sebagai cara
     yang lebih lunak.
   - Foto dan berkas yang hanya dipakai item yang dihapus ikut keluar dari Pusat Bukti.
3. **Setiap fitur bisa ditemukan:** fitur yang tidak punya skenario dan tidak punya folder di Fase
   mana pun tampil di "Belum Masuk Fase", dengan jumlah masalahnya. Halaman fitur menampilkan
   jumlah masalahnya dengan tautan ke Bug Reporting yang sudah tersaring ke fitur itu (saringan
   Fitur baru).
4. **"Aduan user (Phase 1)"** adalah nama sheet di workbook tracker Karirhub yang diimpor lewat
   Impor Bug (ADR 0013): untuk kode fitur yang belum ada, impor membuat fitur baru dengan nama
   sheet-nya. Fitur itu hanya berisi aduan pengguna (masalah), tanpa skenario, sehingga sebelumnya
   tidak tampil di folder Fase mana pun.

## Akibat / Consequences

- Satu migrasi (`0021_account_removal.sql`) yang hanya menambah kolom `users.deleted_at`.
- Penghapusan permanen tidak bisa dibatalkan; setiap dialog Hapus menyebut akibatnya lebih dulu.
