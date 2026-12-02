# ADR 0025: Label Capitals, Full Accessibility Menu, Closing Animations

- Status: Diterima / Accepted (v1.6.0, 2026-12-02)

## Konteks / Context

Standar mutu proyek meminta: label pendek dalam Title Case (EN) dan kapitalisasi judul PUEBI (ID)
lewat `titleCase()`; menu aksesibilitas lengkap (filter warna, pemandu baca, kursor besar,
sembunyikan gambar, bacakan halaman); dan setiap panel, dialog, menu, tab, akordeon, serta
perpindahan halaman punya animasi masuk **dan** keluar, yang diam saat "Kurangi gerakan" aktif.
_The quality standard asks for Title Case / PUEBI labels through titleCase(), a full accessibility
menu, and opening and closing animations everywhere, still with reduced motion._

## Keputusan / Decision

1. **`titleCase(text, locale)`** di `packages/shared/src/title-case.ts`. ID: setiap kata berhuruf
   kapital kecuali kata tugas (di, ke, dari, dan, yang, untuk, pada, dengan, atau, per, tanpa,
   sebagai, ...) yang bukan kata pertama; kedua unsur kata ulang berkapital ("Masing-Masing").
   EN: artikel, konjungsi setara, dan preposisi pendek tetap kecil kecuali kata pertama atau
   terakhir; partikel kata kerja frasa berkapital ("Sign In"). Kata yang sudah memuat huruf
   kapital, angka, atau simbol (UAT, TestBoard, A4, alamat email, `{{nama}}`) tidak diubah,
   sehingga nama tetap seperti sumbernya.
2. **Label ditulis di berkas locale** sudah dalam bentuk `titleCase()`. `apps/web/src/i18n/labels.ts`
   menentukan mana yang label (teks pendek tanpa tanda akhir kalimat, bukan pesan, bukan teks
   hitungan, bukan petunjuk); `labels.test.ts` memeriksa setiap label di kedua bahasa. Kalimat
   tetap sentence case; nama tombol dan status yang disebut di dalam kalimat mengikuti labelnya.
   Label status di berkas unduhan (shared `CODE_LABELS`) ikut, dan impor tetap mengenali bentuk
   lama karena pencocokannya tidak peka huruf besar-kecil.
3. **Menu Aksesibilitas** menambah: Bacakan (suara bawaan perangkat lewat Web Speech API, dibacakan
   per potongan, bisa dihentikan dari bilah di bawah atau dengan Escape), Filter Warna (asli,
   abu-abu, lembut, tajam; `filter` pada `<html>` supaya panel tetap di tempatnya), Pemandu Baca,
   Kursor Besar (SVG 48 px), dan Sembunyikan Gambar (foto dan gambar; ikon, grafik, dan QR tetap).
   Semuanya disimpan per perangkat dan diterapkan sebelum aplikasi dimuat (`a11y-boot.js`).
4. **Animasi tutup.** Dialog, laci, notifikasi, tab, dan halaman: saat dilepas React, salinan
   diamnya (`aria-hidden`, `inert`, tanpa `id`/`name`) memainkan animasi tutup selama 180 ms
   (`components/ui/exit.ts`). Menu dan akordeon `<details>` menunggu animasinya sebelum tertutup.
   Menu Aksesibilitas memakai `usePresence`. Dengan "Kurangi gerakan" (menu atau perangkat),
   semuanya langsung hilang; di tes, bendera itu menyala.

## Akibat / Consequences

- Tes yang mencari teks label memakai ejaan baru; label baru wajib lolos `labels.test.ts`.
- Animasi `::details-content` bawaan browser tidak dipakai: di Chrome yang diuji, isinya kadang
  tidak muncul. Akordeon memakai animasi isi yang sama dengan menu.
- Membacakan halaman bergantung pada suara yang terpasang di perangkat; bila tidak ada, menu
  menjelaskannya.
