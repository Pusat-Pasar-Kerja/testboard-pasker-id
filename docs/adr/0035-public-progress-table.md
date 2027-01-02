# ADR 0035: Tabel Progres Publik dengan Sakelar per Kolom / A Public Progress Table with a Switch per Column

- Status: Diterima / Accepted (v1.15.0, 2027-01-02). Menggantikan bagian 7 ADR 0030 (bentuk dan isi
  Progres Pengembangan di Beranda publik) / Supersedes part 7 of ADR 0030 (the shape and contents of
  Progres Pengembangan on the public home page).

## Konteks / Context

Pemilik menunjukkan sheet progres timnya dan ingin tabel seperti itu tampil di halaman depan publik
untuk Fitur yang dinyalakan. Sampai v1.14.0 bagian itu hanya memuat nama, Fase, Tahap, dan Target
Selesai dalam tiga kelompok tahap. Di tengah pengerjaan Pemilik menambahkan: setiap kolom harus punya
sakelar nyala dan mati sendiri.

_The owner showed the team's progress sheet and asked for a table like it on the public front page,
for the Fitur that are switched on. Until v1.14.0 that section held only the name, Fase, stage and
target, grouped by stage. While it was being built the owner added that every column must have its own
on/off switch._

## Keputusan / Decision

1. **Satu tabel seperti sheet.** Semua Fitur yang dinyalakan ada di satu tabel, urut ID, dengan kepala
   biru dan warna baris menurut tahap: hijau Sudah Rilis, kuning Dalam Pengembangan, merah muda
   Ditunda, putih Daftar Tunggu. Di atasnya ada jumlah per tahap, pencarian, serta saringan Fase dan
   Tahap. Setiap Fitur tampil menurut baris progres terbarunya.
   _One table in the order of the IDs, with the sheet's row colours, the totals per stage, a search and
   two filters; each Fitur by its newest row._
2. **Setiap kolom punya sakelar sendiri** di Pengembangan › Semua Fitur › Atur Kolom, berlaku untuk
   semua Fitur publik di proyek itu. Nama Fitur selalu tampil.
   _Every column has its own switch, for all public Fitur of the project; the name always shows._
3. **Yang menyala sejak awal** (pilihan Pemilik): ID, Fase, Sprint/Rilis, Tahap, Status, % Progres,
   Target Selesai, Dev %, QA %, dan UAT %. **Yang mati:** Product Owner dan Prioritas (ditandai
   Internal), serta Update Terakhir.
   _On from the start, by the owner's choice: the ten columns above. Off: Product Owner and priority,
   marked as internal, and the last update._
4. **Kolom yang mati tidak dikirim server,** bukan hanya disembunyikan di layar. Tindak Lanjut tidak ada
   di daftar sakelar, jadi tidak pernah bisa tampil.
   _A column that is off never leaves the server; the follow-up notes are not on the list at all._
5. **Ikut menyesuaikan.** Jumlah per tahap, saringan, dan warna baris hanya memakai kolom yang menyala.
   Di layar sempit nama Fitur menyempit lebih dulu, lalu tabelnya bergeser ke samping dengan ID dan nama
   Fitur tetap di tempatnya. Di tablet dan ponsel setiap Fitur menjadi satu kartu.
   _Totals, filters and row colours follow the columns that are on; a narrow screen scrolls the table
   beside a fixed ID and name, and small screens show cards._
6. **Izin dan catatan.** Yang boleh mengubah sama dengan yang boleh menyalakan sakelar Publik
   (`devitem.write`), dan perubahannya tercatat di log aktivitas.
   _The same people who may publish a Fitur; changes are in the activity log._

## Akibat / Consequences

- Keputusan v1.11.0 "nama, Fase, Tahap, dan Target Selesai, tanpa persen" tidak berlaku lagi. Persen dan
  status kini boleh dilihat publik, selama Fiturnya dinyalakan.
  _The v1.11.0 decision (four facts, no percentages) no longer applies._
- Tidak ada migrasi. Pilihannya disimpan di `project_settings` (`dev.public_columns`); belum pernah
  dipilih berarti sepuluh kolom di atas. Pilihan ini tidak ikut di berkas unduhan.
  _No migration: the choice lives in project_settings; never chosen means the ten columns._
- Yang boleh dibaca publik dipilih di satu fungsi, `publicDevProject()` di
  `packages/shared/src/development.ts`, untuk server dan mode demo.
  _What the public may read is picked in one function, for the server and the demo alike._
- UAT % dihitung dari semua skenario Fitur, termasuk yang belum diuji. Fitur yang sudah rilis bisa
  menampilkan angka kecil bila sebagian skenarionya belum pernah dicoba.
  _UAT % counts every scenario, tested or not, so a released Fitur can show a low number._
