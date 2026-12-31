# ADR 0029: Pengembangan, a Guide with Pictures, and Using AI

- Status: Diterima / Accepted (v1.10.0, 2026-12-30). Bagian 1, 3, dan 4 diganti ADR 0030 (v1.11.0):
  modul workbook adalah Fitur yang sama dengan di Fase / Parts 1, 3 and 4 superseded by ADR 0030:
  a workbook module is the same Fitur as in a Fase.

## Konteks / Context

Tim pengembang Karirhub mencatat kemajuan di workbook "Update Progress Pengembangan Ekosistem
Aplikasi Karirhub": satu baris per modul (ID `KH-DEV-…`, Phase, Modul/Fitur, Sprint/Rilis, Tahap,
Status, persentase, Tindak Lanjut). Pemilik menjelaskan bahwa workbook itu adalah induk dari Fitur
yang berkaitan dengan Fase tetapi tidak mengikat, dan meminta bagian baru yang menunya muncul di
panel kiri proyek, di atas Fase. Pemilik juga meminta Panduan yang detail dengan tangkapan layar
dan bahasa sehari-hari, serah terima yang bisa dipakai developer dengan atau tanpa AI, dan panduan
memakai AI untuk pengguna yang sudah login. Semuanya dalam satu rilis.
_The developers' progress workbook heads features that relate to phases without being bound to
them; the owner asked for a new section above Fase, a detailed guide with screenshots in everyday
words, a handover for any developer, and an AI guide after sign-in, all in one release._

## Keputusan / Decision

1. **Pengembangan** (pilihan Pemilik "Induk Fitur"): satu baris workbook menjadi satu modul
   (`dev_items`) yang memayungi satu atau beberapa Fitur di Fase mana pun (`dev_item_features`,
   migrasi 0022). Kolom Phase hanya label. Menghapus modul tidak menyentuh Fitur dan skenarionya;
   menghapus Fitur hanya melepas tautannya.
2. **Persentase:** % Progress dan Dev % diisi tim. QA % dihitung dari hasil uji Tanpa UAT, UAT %
   dari hasil uji di UAT: skenario yang hasil terakhirnya Sesuai dibagi semua skenario Fitur yang
   terhubung, dibulatkan. Selama belum ada skenario yang dicoba di jenis itu, angka dari tim yang
   dipakai (`devPercent`). Halaman menandai angka yang dihitung otomatis.
3. **Menu** (pilihan "Per Phase"): kelompok Pengembangan di panel kiri proyek, di atas Fase, berisi
   Semua Modul dan satu folder per label Phase dengan titik status.
4. **Impor dan unduh** (pilihan "Impor Lalu Diubah"): workbook dibaca apa adanya (judul kolom dan
   kata-kata isiannya sendiri); kolom ID menemukan barisnya lagi, jadi impor ulang memperbarui,
   tidak menggandakan. Kolom yang tidak ada di berkas tidak diubah; sel kosong di kolom yang ada
   mengosongkan isinya; tautan Fitur hanya berubah bila selnya berisi kode Fitur. Unduhan memakai
   kolom yang sama ditambah Fitur Terkait, sehingga mengimpor unduhan kembali tidak mengubah apa
   pun. Admin yang menambah, mengubah, dan menghapus (`devitem.write`); semua anggota proyek
   melihat.
5. **Panduan dengan gambar:** gambar diletakkan di bawah langkah yang dijelaskannya, dalam bahasa
   pembaca. Semua gambar diambil dari mode demo (data contoh) oleh
   `scripts/guide-screenshots.mjs`: build demo baru, browser tanpa layar, dan setiap permintaan ke
   `https://paskerid.kemnaker.go.id/testboard/*` dijawab dari build itu lewat CDP Fetch; alamat
   lain ditolak, jadi tidak ada jaringan dan tidak ada data asli. Gambar disimpan sebagai WebP di
   `apps/web/public/panduan/{id,en}/`, ukurannya di `shots.gen.ts`. Label teknis di formulir
   masalah diganti kata sehari-hari (Langkah untuk Mengulang, Yang Seharusnya Terjadi, Yang
   Terjadi).
6. **Memakai AI** (pilihan "Pengguna Biasa"): bagian ini hanya tampil untuk orang yang masuk
   dengan akunnya sendiri, tidak untuk tamu dan sesi meja. TestBoard tidak memanggil AI apa pun dan
   tidak menyebut nama produk AI. Empat contoh perintah (menulis skenario, merapikan laporan
   masalah, meringkas hasil UAT, mengisi workbook) disusun saat halaman dibuka dari definisi kolom
   impor dan label aplikasi, sehingga selalu meminta persis yang dibaca TestBoard. Jawaban berupa
   CSV di dalam blok kode (pembaca CSV kini menerima spasi sebelum tanda kutip). Skenario dari AI
   berstatus Draf, jadi belum ikut UAT sebelum diperiksa. Perintah workbook meminta isi lama disalin
   apa adanya, karena sel kosong menghapus isi saat diimpor. Aturan keselamatan selalu tampil
   lebih dulu: tanpa data pribadi, kata sandi, tautan rahasia, atau kode kartu meja.
7. **Nomor versi** diubah dengan `npm run version:set -- X.Y.Z` (empat `package.json` dan
   lockfile).

_A module heads features in any phase; QA % and UAT % come from results once scenarios were tried;
the menu sits above Fase; the workbook is read as it is and re-imported by ID; guide pictures come
from demo mode through a script that never touches the network; "Using AI" shows only to signed-in
people, names no product, and builds its prompts from the import definitions._

## Akibat / Consequences

- Satu migrasi (`0022_development_items.sql`) yang hanya menambah dua tabel.
- 32 gambar (sekitar 2,6 MB) ikut di repo. Bila tampilan berubah, jalankan
  `npm run guide:screenshots` (atau nama gambarnya saja) lalu lihat hasilnya sebelum rilis.
- Mengganti judul kolom impor atau label nilai otomatis mengubah contoh perintah AI; tes
  `ai-prompts.test.ts` memastikan baris judul yang diminta tetap terbaca impor.
- Jebakan teknis pengambilan gambar dicatat di `docs/ai/LESSONS.md`.
