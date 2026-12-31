# ADR 0031: Fase di Dalam Pengembangan / Phases Inside Development

- Status: Diterima / Accepted (v1.12.0, 2026-12-31). Menggantikan bagian 2 ADR 0030 (menu) /
  Supersedes part 2 of ADR 0030 (the menu).

## Konteks / Context

Menu v1.11.0 punya dua kelompok yang sama-sama memakai kata Fase: Pengembangan dengan folder dari
kolom Phase di workbook, lalu kelompok Fase dengan folder Fase uji. Pemilik bertanya kenapa Semua
Fitur belum memuat semua Fitur (di live, workbook belum pernah diimpor) dan mengusulkan agar Fase
menjadi bagian di bawah Pengembangan, sesuai urutan Pengembangan › Fase › UAT › Bug Reporting.
_The v1.11.0 menu had two groups that both said Fase: Development with folders from the workbook's
Phase column, then the Fase group with the test phases. The owner asked why All Features did not
list every feature (live had never imported the workbook) and suggested putting the phases under
Development, in the order Development › Phase › UAT › Bug Reporting._

## Keputusan / Decision

1. **Satu kelompok Pengembangan:** Semua Fitur, lalu Semua Fase dan folder setiap Fase beserta
   Fitur di dalamnya, termasuk Belum Masuk Fase. Kelompok Fase tersendiri tidak ada lagi.
2. **Tanda + di barisnya masing-masing:** Tambah Fitur di samping Semua Fitur dan Fase Baru di
   samping Semua Fase. Judul kelompok tidak punya tanda +.
3. **Kolom Phase di workbook bukan folder.** Saringannya ada di halaman Semua Fitur (`?fase=`)
   dan bernama Fase Pengembangan, sama dengan formulir dan riwayat; judul kolom tabel tetap Fase
   yang pendek supaya tabel muat di layar 1536 px. Halaman publik tetap mengelompokkan Fitur
   menurut kolom itu. Jejak halaman tidak memuat langkah Phase.
4. **Hak akses tetap:** semua anggota proyek melihat Semua Fitur; Semua Fase dan foldernya hanya
   untuk Admin dan QA Lead.

_One Development group: All Features, then All Phases and every phase folder with its features,
Not in a Phase Yet included; the separate Fase group is gone. Each overview row has its own +. The
workbook's Phase column is no folder: it filters All Features (`?fase=`, a filter called
Development Phase) and still groups the public page; breadcrumbs carry no Phase step. Access is
unchanged._

## Akibat / Consequences

- Folder Phase (`DevPhaseFolder`) keluar dari menu. Teks `nav.devPhaseFolders`, `nav.devFeaturesOf`,
  `nav.devNoPhase`, `nav.phases`, dan `development.filters.allPhases` tidak dipakai lagi dan
  dihapus dari kedua bahasa.
- Panduan, tur, bantuan, dan semua gambar Panduan diperbarui; tes menu menguji urutan yang baru.
- Tidak ada migrasi dan tidak ada perubahan API.

_The Phase folders leave the menu and their unused texts are removed in both languages; the guide,
tour, help and every guide picture are updated, and the menu tests check the new order. No
migration and no API change._
