// Made by scripts/guide-screenshots.mjs (npm run guide:screenshots); do not edit by hand.
// The size of every guide picture, so the page keeps their space while they load.
export const GUIDE_SHOTS = {
  'kartu-meja': { id: { width: 1167, height: 821 }, en: { width: 1167, height: 821 } },
  'uat-kelompok': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'meja-kerja': { id: { width: 780, height: 1688 }, en: { width: 780, height: 1688 } },
  'meja-nama': { id: { width: 780, height: 1688 }, en: { width: 780, height: 1688 } },
  'meja-skenario': { id: { width: 780, height: 1688 }, en: { width: 780, height: 1688 } },
  'meja-jawab': { id: { width: 780, height: 1688 }, en: { width: 780, height: 1688 } },
  jalankan: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'beranda-proyek': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  fase: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'foto-fase': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'foto-semua': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  uat: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'unduh-impor': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  masalah: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'lapor-publik': { id: { width: 780, height: 1688 }, en: { width: 780, height: 1688 } },
  'fitur-publik': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  pengembangan: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'pengembangan-tambah': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'pengembangan-fitur': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'pengembangan-fase': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'pengembangan-publik': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'pengembangan-kolom': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  publik: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  pengguna: { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'massal-pilih': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'massal-hapus': { id: { width: 1920, height: 1200 }, en: { width: 1920, height: 1200 } },
  'massal-tambah': { id: { width: 1920, height: 1380 }, en: { width: 1920, height: 1380 } },
} as const

export type GuideShot = keyof typeof GUIDE_SHOTS
