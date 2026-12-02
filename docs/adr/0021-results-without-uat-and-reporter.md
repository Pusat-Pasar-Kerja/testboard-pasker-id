# ADR 0021 - Hasil dan bukti tanpa UAT; "Dilaporkan oleh" (nama + email)

- **Status:** Diterima (v1.3.0, migration `0018`)
- **Pemutus:** Pemilik proyek, 2 Desember 2026
- **Terkait:** ADR 0016 (Mode Workshop), ADR 0019 (Fase › Fitur › Skenario, UAT), ADR 0020 (penugasan fitur)

## Latar

UAT dipakai untuk acara uji bersama. Di luar acara, Admin tetap perlu mencatat hasil uji dan bukti (foto) pada skenario, dan halaman skenario harus selalu menunjukkan apakah skenario itu sudah dicoba dan oleh siapa, dari UAT maupun bukan. Pemilik juga meminta setiap hasil dan bukti membawa satu nama pengisi beserta emailnya.

Pilihan Pemilik:

- hasil tanpa UAT dicatat langsung di halaman skenario;
- satu nama wajib dan terisi otomatis: nama akun yang masuk (bisa diganti), atau di Mode Mudah nama anggota kelompok yang dipilih;
- email ikut tercatat; orang yang masuk dengan akun tidak mengisinya lagi; peserta meja mengetik email sekali per orang (terisi otomatis bila Admin sudah mencatatnya).

## Keputusan

1. **Satu tempat untuk semua hasil.** Hasil tanpa UAT disimpan di tabel yang sama dengan hasil UAT (`test_run_cases`, `test_executions`, `execution_files`). Setiap Fase punya satu "run rutin" yang dibuat otomatis saat hasil pertama dicatat (`test_runs.run_kind = 'ROUTINE'`, nama "Tanpa UAT"). Skenario tanpa Fase memakai run rutin proyek tanpa Fase. Run rutin tidak pernah tampil sebagai UAT: daftar UAT, panel kiri, halaman publik, Mode Mudah, dan "Tugas saya" hanya membaca `run_kind = 'UAT'`.
2. **Catat hasil dari halaman skenario.** Tombol "Catat Hasil" (Admin dan Super Admin) memastikan skenario ada di run rutin Fase-nya, lalu membuka halaman catat hasil yang sama dengan UAT (langkah, hasil, foto, masalah). Salinan skenario di run rutin selalu diperbarui ke versi terbaru sebelum hasil baru dicatat, karena di luar acara tidak ada versi yang perlu dibekukan.
3. **Riwayat di halaman skenario.** Tab "Hasil" menampilkan semua percobaan dari terbaru: hasil, sumber (nama UAT atau "Tanpa UAT"), waktu, pengisi, dan jumlah bukti. Hasil terakhir dari mana pun tampil di kepala halaman skenario dan sebagai kolom "Hasil terakhir" di daftar skenario (`latest_result` pada setiap skenario), sehingga di Fase › Fitur langsung terlihat mana yang sudah diisi. Tab "Dipakai di UAT" hanya berisi UAT.
4. **Dilaporkan oleh.** `test_executions` mendapat `reporter_name` dan `reporter_email`, salinan nama dan email saat hasil disimpan:
   - di aplikasi: terisi dari akun yang masuk dan bisa diganti (misalnya mencatat atas nama penguji lain);
   - di Mode Mudah: nama anggota yang dipilih dan emailnya.
     Hasil lama yang belum punya kolom ini menampilkan nama penguji atau akun seperti sebelumnya.
5. **Email peserta meja.** Email anggota yang punya akun diambil dari akunnya. Anggota tanpa akun mengetik emailnya sekali, saat pertama memilih namanya di meja, lalu email itu disimpan sebagai kontak di `workshop_table_members.contact_email`. Email yang diketik di meja **tidak** membuat atau menautkan akun, karena email saja tidak pernah membuka data siapa pun. Masalah yang dilaporkan dari meja membawa email yang sama di `defects.reporter_contact`. Hasil dengan nama anggota yang belum punya email ditolak server (`EMAIL_REQUIRED`), dan bila meja punya daftar nama, layar skenario meminta nama dipilih dulu. Saat meja mengubah daftar namanya, nama yang tetap ada mempertahankan barisnya, sehingga email dan penugasan fiturnya tidak hilang.
6. **Privasi.** Halaman Kebijakan Privasi (`/privasi`, ID dan EN) menjelaskan data yang disimpan, tujuannya, dasar pemrosesan, siapa yang bisa melihatnya, berapa lama disimpan, hak pemilik data, dan kontak, mengikuti UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (Pasal 5-13 untuk hak, Pasal 20-22 untuk dasar dan bentuk persetujuan; [JDIH BPK](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)). Kontaknya diambil dari "Kontak bantuan" di Pengaturan, sehingga Super Admin bisa memperbaruinya tanpa developer. Isian email di meja dan formulir lapor publik memakai centang persetujuan yang menautkan halaman itu.

## Akibat

- Migration `0018` hanya menambah kolom (`test_runs.run_kind`, `test_executions.reporter_name`, `test_executions.reporter_email`, `workshop_table_members.contact_email`) dan satu indeks. Tidak ada data yang dihapus; aman dijalankan ulang.
- Laporan dan ekspor hasil ikut membaca run rutin, dengan sumber "Tanpa UAT".
