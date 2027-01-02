/**
 * FICTITIOUS demo data for the presentation prototype (VITE_DEMO_MODE=true).
 * Nothing here comes from real UAT workbooks: projects, people and scenarios are invented,
 * and every person is labelled "Demo". Generation is deterministic (seeded PRNG) so the
 * prototype and tests always show the same numbers.
 */
import type {
  CaseSnapshot,
  CycleStatus,
  DefectPriority,
  DefectSeverity,
  DefectSourceKind,
  DefectStatus,
  DevPriority,
  DevPublicColumn,
  DevStage,
  DevStatus,
  ExecutionKind,
  ExecutionStatus,
  ExecutionStepResultDto,
  EvidenceType,
  FileFailureReason,
  FileProcessingStatus,
  FileScanStatus,
  MemberRole,
  RunStatus,
  TestCasePriority,
  TestCaseStatus,
  TestType,
  WorkshopFeatureState,
} from '@testboard/shared'
import { addDemoPhotos } from './demo-photos.js'

export interface MockUser {
  id: string
  display_name: string
  email: string
  /** Workshop table card account (ADR 0016): never listed as a person. */
  kind?: 'TABLE'
}

export interface MockProject {
  id: string
  project_code: string
  name: string
  description: string
  bugPrefix: string
  members: { userId: string; role: MemberRole }[]
  /** "Atur Kolom" of the public progress table (ADR 0035); left out = the usual columns. */
  publicColumns?: DevPublicColumn[]
  /** Admin console (demo): archived = read-only, plus who created it and when. */
  archived?: boolean
  createdAt?: string
  createdBy?: string | null
}

export interface MockModule {
  id: string
  projectId: string
  module_code: string
  name: string
  description?: string | null
  /** Shown in Progres Pengembangan on the public home page (ADR 0030). */
  dev_public?: boolean
}

export interface MockCase {
  id: string
  projectId: string
  /** Archived because it was merged into this case (ADR 0013). */
  mergedInto?: string | null
  /** The Fase the scenario is saved in (ADR 0019); null = not in a Fase yet. */
  cycleId: string | null
  moduleId: string
  suiteName: string
  case_code: string
  category: string
  title: string
  requirement_refs: string | null
  priority_code: TestCasePriority
  test_type_code: TestType
  actor_label: string
  preconditions: string
  steps: string[]
  expected_result: string
  case_status: TestCaseStatus
  current_version: number
  createdBy: string
  updatedBy: string
  created_at: string
  updated_at: string
  revisions: {
    revision_number: number
    changedBy: string
    change_reason: string
    changed_at: string
  }[]
  files?: MockFileLink[]
}

/** A test run; since ADR 0019 every run is a UAT of the Fase in `cycleId` ('' = no Fase). */
export interface MockRun {
  id: string
  projectId: string
  cycleId: string
  run_code: string
  name: string
  environment_name: string
  build_version: string
  environment_url: string
  status_code: RunStatus
  starts_at: string | null
  ends_at: string | null
  /** ROUTINE = the per-Fase run for results without a UAT (ADR 0021); absent = a UAT. */
  kind?: 'UAT' | 'ROUTINE'
  /** The UAT's own public view (ADR 0019): on the front page, field by field. */
  is_public?: boolean
  public_fields?: string[]
  public_intro?: string | null
  /** ADR 0024: short link code, preview picture (a blob address in the demo), minutes. */
  shareCode?: string | null
  shareImage?: { url: string; at: string } | null
  minutes?: Record<string, unknown> | null
}

export interface MockCycle {
  id: string
  projectId: string
  cycle_code: string
  title: string
  description?: string | null
  status_code?: CycleStatus
  starts_on?: string | null
  ends_on?: string | null
  /**
   * Legacy public view of a whole Fase (ADR 0016). Migration 0015 copied it to the UATs of the
   * Fase and to Bug Reporting; nothing reads it for the public pages any more.
   */
  is_public?: boolean
  public_fields?: string[]
  public_intro?: string | null
}

/** A feature tested in a UAT and what its public page shows for it (uat_features). */
export interface MockUatFeature {
  runId: string
  moduleId: string
  state: WorkshopFeatureState
}

/** A feature folder an Admin added to a Fase, possibly still empty (workshop_features). */
export interface MockPhaseFeature {
  cycleId: string
  moduleId: string
}

/** A group (kelompok, meja) of a UAT with its printed table card (ADR 0016, 0019). */
export interface MockTable {
  id: string
  projectId: string
  cycleId: string
  runId: string | null
  /**
   * The card's own sign-in account. The data source creates these WORKSHOP users, so the
   * seed's user list only holds people (and the local dev seed never turns a card into one).
   */
  userId: string
  name: string
  /** Nomor meja printed on the card; null = none. */
  tableNumber: number | null
  moduleIds: string[]
  code: string
  validFrom: string | null
  validUntil: string
  revokedAt: string | null
}

/** A person taking part in a UAT, in a group or not yet (workshop_table_members). */
export interface MockParticipant {
  id: string
  runId: string | null
  tableId: string | null
  sortOrder: number
  name: string
  /** Their User account (an Admin entered an e-mail); null = a name only. */
  userId: string | null
  /** E-mail typed at the table: a contact, never an account (ADR 0021). */
  contactEmail?: string | null
}

/**
 * A feature of a UAT assigned to one person by name (uat_feature_people, ADR 0020). A group's
 * features are its table's `moduleIds`; only the people listed try a feature's scenarios.
 */
export interface MockFeaturePerson {
  /** The participant (workshop_table_members.id). */
  memberId: string
  moduleId: string
}

/** Bug Reporting of a project (project_settings "bugs.*"); a missing row = all off. */
export interface MockBugReporting {
  projectId: string
  is_public: boolean
  public_fields: string[]
  public_intro: string | null
  accept_reports: boolean
  /** The features people can choose in the public form; missing = never chosen. */
  report_features?: string[] | null
}

/** A short link …/K7QM (ADR 0026); a table card's link belongs to its card code. */
export interface MockShortLink {
  code: string
  kind: 'UAT' | 'BUGS' | 'TABLE' | 'FILE'
  projectId: string
  targetId: string
  targetKey: string
}

export interface MockRunCase {
  id: string
  runId: string
  caseId: string
  assignedTo: string | null
  case_version: number
  sort_order: number
  /** Frozen definition (set when added through the UI; seeded rows use the live case). */
  snapshot?: CaseSnapshot
}

export interface MockExecution {
  id: string
  runCaseId: string
  attempt_number: number
  execution_kind: ExecutionKind
  result_status: ExecutionStatus
  actual_result: string | null
  testerId: string
  tested_at: string
  notes?: string | null
  browser_name?: string | null
  device_name?: string | null
  operating_system?: string | null
  step_results?: ExecutionStepResultDto[]
  files?: MockFileLink[]
  /** Imported legacy result: tester name as text, never an account (ADR 0009). */
  legacyTester?: string | null
  /** "Dilaporkan oleh" (ADR 0021). */
  reporterName?: string | null
  reporterEmail?: string | null
}

/** Demo evidence: kept in memory only (object URLs), never sent anywhere. */
export interface MockFile {
  id: string
  projectId: string
  evidence_type: EvidenceType
  original_filename: string
  original_mime: string
  stored_mime: string
  original_size_bytes: number
  stored_size_bytes: number | null
  compression_method: string | null
  compression_note: string | null
  processing_status: FileProcessingStatus
  scan_status: FileScanStatus
  scan_engine: string | null
  failure_reason: FileFailureReason | null
  uploadedBy: string
  uploaded_at: string
  processed_at: string | null
  deleted: boolean
  /** Object URL of the browser-side file, for previews in the demo. */
  url: string | null
}

export interface MockFileLink {
  fileId: string
  caption: string | null
  step_number: number | null
}

export interface MockDefect {
  id: string
  projectId: string
  moduleId: string | null
  cycleId?: string | null
  legacyReporterName?: string | null
  reportedAt?: string | null
  sourceReference?: string | null
  bug_code: string
  title: string
  description: string
  steps_to_reproduce: string
  expected_behavior: string
  actual_behavior: string
  severity_code: DefectSeverity
  priority_code: DefectPriority
  status_code: DefectStatus
  source_kind: DefectSourceKind
  environment_name: string
  build_version: string
  browser_name: string
  fixed_in_version: string | null
  reportedBy: string
  assignedTo: string | null
  created_at: string
  updated_at: string
  executionIds: string[]
  history: {
    from: DefectStatus | null
    to: DefectStatus
    by: string
    comment: string | null
    at: string
  }[]
  comments: {
    id: string
    authorId: string
    body: string
    created_at: string
    /** When the writer corrected it (ADR 0028). */
    edited_at?: string | null
  }[]
  files?: MockFileLink[]
  /** Closed as the same problem as this bug (Mode Workshop review). */
  duplicateOf?: string | null
  /** Reviewed by a facilitator in "Masalah masuk", or an Admin (public reports). */
  reviewedAt?: string | null
  /** How to reach someone who used the public report form; never shown publicly. */
  reporterContact?: string | null
}

/** A row of the progress workbook (Pengembangan, ADR 0029), owned by one Fitur (ADR 0030). */
export interface MockDevItem {
  id: string
  projectId: string
  moduleId: string
  code: string
  phase_label: string | null
  title: string
  release_label: string | null
  product_owner: string | null
  priority: DevPriority | null
  stage: DevStage
  status: DevStatus
  progress_pct: number | null
  dev_pct: number | null
  qa_pct: number | null
  uat_pct: number | null
  target_text: string | null
  follow_up: string | null
  last_update_on: string | null
  updated_at: string
}

export interface MockDb {
  currentUserId: string
  users: MockUser[]
  projects: MockProject[]
  modules: MockModule[]
  cases: MockCase[]
  cycles: MockCycle[]
  runs: MockRun[]
  runCases: MockRunCase[]
  executions: MockExecution[]
  defects: MockDefect[]
  files: MockFile[]
  /** ADR 0019: Fase > Fitur > Skenario, UATs with people and groups, Bug Reporting. */
  phaseFeatures: MockPhaseFeature[]
  uatFeatures: MockUatFeature[]
  tables: MockTable[]
  participants: MockParticipant[]
  /** ADR 0020: features assigned to people by name (groups use their table's features). */
  featurePeople: MockFeaturePerson[]
  bugReporting: MockBugReporting[]
  shortLinks: MockShortLink[]
  /** ADR 0029: rows of the progress workbook and the features they head. */
  devItems: MockDevItem[]
}

/** Small deterministic PRNG (mulberry32). */
function createRandom(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const iso = (date: string, hour = 9, minute = 0) =>
  `${date}T${String(hour - 7).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`

type CaseTemplate = [
  category: string,
  title: string,
  type: TestType,
  priority: TestCasePriority,
  actor: string,
  preconditions: string,
  steps: string[],
  expected: string,
]

interface ProjectBlueprint {
  code: string
  name: string
  description: string
  bugPrefix: string
  modules: { code: string; name: string; suite: string; cases: CaseTemplate[] }[]
}

const USERS: MockUser[] = [
  { id: '1', display_name: 'Demo Admin', email: 'admin@demo.invalid' },
  { id: '2', display_name: 'Demo QA Lead', email: 'qa.lead@demo.invalid' },
  { id: '3', display_name: 'Demo Penguji 1', email: 'penguji1@demo.invalid' },
  { id: '4', display_name: 'Demo Penguji 2', email: 'penguji2@demo.invalid' },
  { id: '5', display_name: 'Demo Developer', email: 'developer@demo.invalid' },
  { id: '6', display_name: 'Demo Pemantau', email: 'pemantau@demo.invalid' },
]

/**
 * Only three kinds of people (ADR 0019): the ADMIN/QA_LEAD rows are legacy manager rows, and
 * the former Developer and Pemantau are Pengguna (TESTER) now, like migration 0015 made them.
 */
const MEMBERS: MockProject['members'] = [
  { userId: '1', role: 'ADMIN' },
  { userId: '2', role: 'QA_LEAD' },
  { userId: '3', role: 'TESTER' },
  { userId: '4', role: 'TESTER' },
  { userId: '5', role: 'TESTER' },
  { userId: '6', role: 'TESTER' },
]

const LOGIN_PRE = 'Akun uji (fiktif) aktif dan dapat login.'

const PROJECTS: ProjectBlueprint[] = [
  {
    code: 'DEMO-KARIR',
    name: 'Demo Portal Karier',
    description: 'Proyek contoh fiktif: portal lowongan kerja untuk presentasi TestBoard.',
    bugPrefix: 'BUG-DKR',
    modules: [
      {
        code: 'AUTH',
        name: 'Autentikasi',
        suite: 'Autentikasi Pengguna',
        cases: [
          [
            'Login',
            'Pengguna masuk dengan akun yang valid',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Buka halaman login.', 'Isi email dan kata sandi akun uji.', 'Klik tombol Masuk.'],
            'Pengguna diarahkan ke dasbor sesuai perannya.',
          ],
          [
            'Login',
            'Sistem menolak kata sandi yang salah',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            [
              'Buka halaman login.',
              'Isi email terdaftar dengan kata sandi salah.',
              'Klik tombol Masuk.',
            ],
            'Pesan galat umum tampil dan sesi tidak dibuat.',
          ],
          [
            'Login',
            'Akun nonaktif tidak dapat masuk',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Akun uji berstatus nonaktif.',
            ['Buka halaman login.', 'Isi kredensial akun nonaktif.', 'Klik tombol Masuk.'],
            'Login ditolak dengan pesan yang tidak membocorkan status akun.',
          ],
          [
            'Sesi',
            'Sesi berakhir setelah keluar',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Masuk ke aplikasi.', 'Klik Keluar.', 'Tekan tombol Back pada browser.'],
            'Halaman terproteksi tidak dapat diakses kembali tanpa login.',
          ],
          [
            'Akses',
            'Halaman admin tidak dapat dibuka pencari kerja',
            'RBAC',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Masuk sebagai pencari kerja.', 'Buka URL halaman admin secara langsung.'],
            'Sistem menampilkan halaman akses ditolak.',
          ],
          [
            'Lupa kata sandi',
            'Tautan reset kata sandi terkirim',
            'POSITIVE',
            'SHOULD_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Klik Lupa kata sandi.', 'Isi email terdaftar.', 'Kirim formulir.'],
            'Pesan konfirmasi tampil tanpa menyebut apakah email terdaftar.',
          ],
        ],
      },
      {
        code: 'LOKER',
        name: 'Lowongan Kerja',
        suite: 'Pencarian & Detail Lowongan',
        cases: [
          [
            'Pencarian',
            'Mencari lowongan dengan kata kunci',
            'POSITIVE',
            'MUST_HAVE',
            'Pengunjung',
            'Terdapat lowongan contoh berstatus tayang.',
            ['Buka halaman lowongan.', 'Ketik kata kunci posisi.', 'Tekan Enter.'],
            'Daftar lowongan yang relevan tampil beserta jumlah hasil.',
          ],
          [
            'Pencarian',
            'Filter lowongan berdasarkan lokasi',
            'POSITIVE',
            'MUST_HAVE',
            'Pengunjung',
            'Terdapat lowongan di beberapa lokasi.',
            ['Buka halaman lowongan.', 'Pilih filter lokasi.', 'Terapkan filter.'],
            'Hanya lowongan di lokasi terpilih yang tampil.',
          ],
          [
            'Pencarian',
            'Pencarian tanpa hasil menampilkan pesan kosong',
            'NEGATIVE',
            'SHOULD_HAVE',
            'Pengunjung',
            'Tidak ada lowongan dengan kata kunci uji.',
            ['Cari kata kunci acak yang tidak ada.'],
            'Pesan "tidak ada hasil" dan saran pencarian tampil.',
          ],
          [
            'Detail',
            'Detail lowongan menampilkan informasi lengkap',
            'POSITIVE',
            'MUST_HAVE',
            'Pengunjung',
            'Terdapat lowongan contoh berstatus tayang.',
            ['Buka salah satu lowongan.'],
            'Judul, perusahaan, lokasi, gaji (jika ada), dan persyaratan tampil.',
          ],
          [
            'Detail',
            'Lowongan kedaluwarsa tidak dapat dilamar',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Terdapat lowongan yang sudah lewat tanggal tutup.',
            ['Masuk sebagai pencari kerja.', 'Buka lowongan kedaluwarsa.'],
            'Tombol Lamar nonaktif dan label "Ditutup" tampil.',
          ],
          [
            'Kinerja',
            'Halaman daftar lowongan termuat di bawah 3 detik',
            'SLA',
            'SHOULD_HAVE',
            'Pengunjung',
            'Koneksi uji standar.',
            ['Buka halaman lowongan.', 'Catat waktu muat halaman.'],
            'Konten utama tampil dalam waktu kurang dari 3 detik.',
          ],
          [
            'Tampilan',
            'Daftar lowongan nyaman di layar ponsel',
            'UI_UX',
            'SHOULD_HAVE',
            'Pengunjung',
            'Perangkat atau emulator layar 375 px.',
            ['Buka halaman lowongan di ponsel.', 'Gulir daftar dan buka filter.'],
            'Tidak ada geser horizontal; tombol mudah disentuh.',
          ],
        ],
      },
      {
        code: 'PROFIL',
        name: 'Profil Pencari Kerja',
        suite: 'Profil & Dokumen',
        cases: [
          [
            'Profil',
            'Melengkapi data profil',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Buka halaman Profil.', 'Isi data wajib.', 'Klik Simpan.'],
            'Data tersimpan dan persentase kelengkapan profil bertambah.',
          ],
          [
            'Profil',
            'Validasi format nomor telepon',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            LOGIN_PRE,
            ['Buka halaman Profil.', 'Isi nomor telepon dengan huruf.', 'Klik Simpan.'],
            'Pesan galat tampil di bawah kolom nomor telepon.',
          ],
          [
            'Dokumen',
            'Mengunggah CV dalam format PDF',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Tersedia file PDF contoh di bawah 2 MB.',
            ['Buka bagian Dokumen.', 'Pilih file PDF.', 'Klik Unggah.'],
            'CV tersimpan dan dapat dipratinjau.',
          ],
          [
            'Dokumen',
            'Menolak unggahan file berformat EXE',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Tersedia file EXE contoh.',
            ['Buka bagian Dokumen.', 'Pilih file EXE.', 'Klik Unggah.'],
            'Unggahan ditolak dengan pesan format tidak didukung.',
          ],
          [
            'Integrasi',
            'Data identitas tersinkron dari layanan akun',
            'INTEGRATION',
            'SHOULD_HAVE',
            'Pencari kerja',
            'Layanan akun uji tersedia.',
            ['Masuk dengan akun uji.', 'Buka halaman Profil.'],
            'Nama dan email terisi otomatis dan bersifat baca-saja.',
          ],
          [
            'Privasi',
            'Profil tidak terlihat oleh pengguna lain tanpa izin',
            'RBAC',
            'MUST_HAVE',
            'Pencari kerja',
            'Dua akun pencari kerja uji.',
            ['Masuk sebagai akun A.', 'Buka URL profil akun B.'],
            'Akses ditolak; data akun B tidak tampil.',
          ],
        ],
      },
      {
        code: 'LAMAR',
        name: 'Lamaran',
        suite: 'Proses Lamaran',
        cases: [
          [
            'Lamaran',
            'Melamar lowongan dengan profil lengkap',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Profil lengkap dan CV tersedia.',
            ['Buka lowongan tayang.', 'Klik Lamar.', 'Konfirmasi lamaran.'],
            'Lamaran tercatat dan status "Terkirim" tampil.',
          ],
          [
            'Lamaran',
            'Melamar dua kali ke lowongan yang sama ditolak',
            'NEGATIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Sudah melamar lowongan uji.',
            ['Buka lowongan yang sudah dilamar.', 'Klik Lamar lagi.'],
            'Sistem menolak dan menampilkan status lamaran sebelumnya.',
          ],
          [
            'Lamaran',
            'Profil belum lengkap diminta melengkapi data',
            'NEGATIVE',
            'SHOULD_HAVE',
            'Pencari kerja',
            'Profil belum lengkap.',
            ['Buka lowongan tayang.', 'Klik Lamar.'],
            'Pengguna diarahkan ke bagian profil yang belum lengkap.',
          ],
          [
            'Riwayat',
            'Riwayat lamaran menampilkan status terbaru',
            'POSITIVE',
            'MUST_HAVE',
            'Pencari kerja',
            'Terdapat beberapa lamaran uji.',
            ['Buka menu Riwayat Lamaran.'],
            'Setiap lamaran tampil dengan status dan tanggal terbaru.',
          ],
          [
            'Notifikasi',
            'Notifikasi saat status lamaran berubah',
            'INTEGRATION',
            'COULD_HAVE',
            'Pencari kerja',
            'Pemberi kerja uji mengubah status lamaran.',
            ['Ubah status lamaran dari sisi pemberi kerja.', 'Periksa notifikasi pelamar.'],
            'Notifikasi in-app diterima dengan status baru.',
          ],
        ],
      },
      {
        code: 'ADM',
        name: 'Konsol Admin',
        suite: 'Verifikasi Lowongan',
        cases: [
          [
            'Verifikasi',
            'Admin menyetujui lowongan baru',
            'POSITIVE',
            'MUST_HAVE',
            'Admin verifikator',
            'Terdapat lowongan menunggu verifikasi.',
            ['Masuk sebagai admin.', 'Buka antrean verifikasi.', 'Setujui lowongan.'],
            'Lowongan berubah menjadi tayang dan tercatat di log audit.',
          ],
          [
            'Verifikasi',
            'Admin menolak lowongan dengan alasan wajib',
            'NEGATIVE',
            'MUST_HAVE',
            'Admin verifikator',
            'Terdapat lowongan menunggu verifikasi.',
            ['Buka lowongan di antrean.', 'Klik Tolak tanpa mengisi alasan.'],
            'Penolakan tidak dapat disimpan sebelum alasan diisi.',
          ],
          [
            'Akses',
            'Admin wilayah hanya melihat antrean wilayahnya',
            'RBAC',
            'MUST_HAVE',
            'Admin wilayah',
            'Lowongan dari beberapa wilayah tersedia.',
            ['Masuk sebagai admin wilayah A.', 'Buka antrean verifikasi.'],
            'Hanya lowongan wilayah A yang tampil.',
          ],
          [
            'SLA',
            'Lowongan melewati batas waktu ditandai terlambat',
            'SLA',
            'SHOULD_HAVE',
            'Admin verifikator',
            'Lowongan menunggu lebih dari 2 hari kerja.',
            ['Buka antrean verifikasi.'],
            'Lowongan diberi penanda terlambat dan berada di urutan atas.',
          ],
          [
            'Laporan',
            'Ekspor rekap verifikasi ke CSV',
            'POSITIVE',
            'COULD_HAVE',
            'Admin pusat',
            'Terdapat data verifikasi bulan berjalan.',
            ['Buka menu Laporan.', 'Pilih periode.', 'Klik Ekspor CSV.'],
            'File CSV terunduh dengan kolom sesuai tampilan.',
          ],
        ],
      },
    ],
  },
  {
    code: 'DEMO-LATIH',
    name: 'Demo Portal Pelatihan',
    description: 'Proyek contoh fiktif: pendaftaran pelatihan daring.',
    bugPrefix: 'BUG-DLT',
    modules: [
      {
        code: 'KATALOG',
        name: 'Katalog Pelatihan',
        suite: 'Katalog',
        cases: [
          [
            'Katalog',
            'Menampilkan daftar pelatihan aktif',
            'POSITIVE',
            'MUST_HAVE',
            'Pengunjung',
            'Terdapat pelatihan aktif.',
            ['Buka halaman katalog.'],
            'Pelatihan aktif tampil dengan jadwal dan kuota.',
          ],
          [
            'Katalog',
            'Filter pelatihan berdasarkan kategori',
            'POSITIVE',
            'SHOULD_HAVE',
            'Pengunjung',
            'Pelatihan di beberapa kategori.',
            ['Pilih kategori.', 'Terapkan filter.'],
            'Hanya pelatihan pada kategori terpilih yang tampil.',
          ],
          [
            'Katalog',
            'Pelatihan penuh menampilkan status kuota habis',
            'NEGATIVE',
            'MUST_HAVE',
            'Peserta',
            'Pelatihan dengan kuota penuh.',
            ['Buka detail pelatihan penuh.'],
            'Tombol Daftar nonaktif dan label "Kuota penuh" tampil.',
          ],
        ],
      },
      {
        code: 'DAFTAR',
        name: 'Pendaftaran',
        suite: 'Pendaftaran Peserta',
        cases: [
          [
            'Pendaftaran',
            'Peserta mendaftar pelatihan',
            'POSITIVE',
            'MUST_HAVE',
            'Peserta',
            LOGIN_PRE,
            ['Buka pelatihan.', 'Klik Daftar.', 'Konfirmasi.'],
            'Pendaftaran tercatat dan bukti daftar dapat diunduh.',
          ],
          [
            'Pendaftaran',
            'Mendaftar dua pelatihan di jadwal yang sama ditolak',
            'NEGATIVE',
            'MUST_HAVE',
            'Peserta',
            'Sudah terdaftar pada pelatihan dengan jadwal bentrok.',
            ['Daftar pada pelatihan kedua.'],
            'Sistem menolak dan menjelaskan bentrok jadwal.',
          ],
          [
            'Pendaftaran',
            'Pembatalan pendaftaran sebelum batas waktu',
            'POSITIVE',
            'SHOULD_HAVE',
            'Peserta',
            'Terdaftar pada pelatihan uji.',
            ['Buka Pelatihan Saya.', 'Klik Batalkan.'],
            'Status berubah menjadi dibatalkan dan kuota kembali.',
          ],
          [
            'Akses',
            'Instruktur tidak dapat mengubah data peserta',
            'RBAC',
            'MUST_HAVE',
            'Instruktur',
            'Akun instruktur uji.',
            ['Masuk sebagai instruktur.', 'Buka data peserta.'],
            'Data peserta hanya dapat dibaca.',
          ],
        ],
      },
      {
        code: 'SERT',
        name: 'Sertifikat',
        suite: 'Penerbitan Sertifikat',
        cases: [
          [
            'Sertifikat',
            'Sertifikat terbit setelah lulus',
            'POSITIVE',
            'MUST_HAVE',
            'Peserta',
            'Peserta menyelesaikan seluruh modul.',
            ['Buka Pelatihan Saya.', 'Klik Unduh Sertifikat.'],
            'Sertifikat PDF terunduh dengan nama dan nomor unik.',
          ],
          [
            'Sertifikat',
            'Sertifikat tidak tersedia sebelum lulus',
            'NEGATIVE',
            'MUST_HAVE',
            'Peserta',
            'Peserta belum menyelesaikan modul.',
            ['Buka Pelatihan Saya.'],
            'Tombol Unduh Sertifikat tidak tersedia.',
          ],
          [
            'Verifikasi',
            'Verifikasi keaslian sertifikat lewat kode',
            'INTEGRATION',
            'SHOULD_HAVE',
            'Pengunjung',
            'Kode sertifikat uji tersedia.',
            ['Buka halaman verifikasi.', 'Masukkan kode sertifikat.'],
            'Data sertifikat yang valid tampil.',
          ],
        ],
      },
    ],
  },
]

const FAIL_NOTES = [
  'Tombol Simpan tidak merespons setelah formulir diisi lengkap.',
  'Pesan galat tampil dalam bahasa Inggris, seharusnya bahasa Indonesia.',
  'Halaman memuat lebih dari 8 detik pada koneksi uji.',
  'Data yang sudah disimpan hilang setelah halaman dimuat ulang.',
  'Tata letak bergeser dan tombol terpotong di layar 375 px.',
  'Pengguna lain dapat melihat data yang seharusnya privat.',
]

const BLOCK_NOTES = [
  'Data uji belum tersedia di lingkungan staging.',
  'Layanan integrasi pihak ketiga tidak dapat diakses saat pengujian.',
]

const SEVERITY_CYCLE: DefectSeverity[] = ['HIGH', 'MEDIUM', 'CRITICAL', 'LOW', 'MEDIUM', 'HIGH']
const PRIORITY_FOR: Record<DefectSeverity, DefectPriority> = {
  CRITICAL: 'URGENT',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
  INFO: 'LOW',
}

/**
 * The workshop Fase of the main project was public (ADR 0016) with these fields. Like
 * migration 0015, its UATs now carry the view (without the problem fields) and the problem
 * fields became the project's public Bug Reporting.
 */
const WORKSHOP_PUBLIC = {
  uatFields: [
    'cycle.description',
    'cycle.period',
    'cycle.progress',
    'features.list',
    'features.progress',
    'features.tables',
  ],
  bugFields: ['bugs.list', 'bugs.code', 'bugs.feature'],
  intro: 'Forum workshop UAT bersama. Peserta masuk dengan kartu meja.',
}

/** The three demo tables (meja) of the workshop UAT: people at the table, by name only. */
const WORKSHOP_TABLES = [
  { name: 'Meja 1', code: '246810', people: ['Bu Sri', 'Pak Budi', 'Bu Ani'] },
  { name: 'Meja 2', code: '135791', people: ['Pak Joko', 'Bu Rina'] },
  { name: 'Meja 3', code: '112233', people: ['Pak Dedi', 'Bu Wati', 'Pak Agus'] },
]

/** Nomor meja from the first number in a table name ("Meja 3" -> 3), like migration 0015. */
export function tableNumberOf(name: string): number | null {
  const match = /[0-9]{1,3}/.exec(name)
  return match ? Number(match[0]) : null
}

const byNumericId = (a: string, b: string) => Number(a) - Number(b)

/**
 * Fill the Drive-like structure (ADR 0019) the way migration 0015 fills it from older data:
 * scenarios sit in a Fase, every UAT has its features, its public view and its people, and
 * the main project's public problem list became its Bug Reporting. Runs after the base data
 * so no existing id or random draw moves.
 */
function addStructure(db: MockDb, id: () => string) {
  const caseOf = (caseId: string) => db.cases.find((c) => c.id === caseId)
  const runCasesOf = (runId: string) =>
    db.runCases.filter((rc) => rc.runId === runId).sort((a, b) => a.sort_order - b.sort_order)

  // 1. A scenario sits in the Fase of the UATs it was used in (the first Fase when several),
  //    else in the project's only Fase.
  for (const testCase of db.cases) {
    const phases = db.runCases
      .filter((rc) => rc.caseId === testCase.id)
      .map((rc) => db.runs.find((r) => r.id === rc.runId)?.cycleId ?? '')
      .filter(Boolean)
      .sort(byNumericId)
    const only = db.cycles.filter((cy) => cy.projectId === testCase.projectId)
    testCase.cycleId = phases[0] ?? (only.length === 1 ? (only[0]?.id ?? null) : null)
  }

  // 2. A UAT tests the features of its scenarios (state: the Fase had none, so OPEN).
  for (const run of db.runs) {
    const seen = new Set<string>()
    for (const rc of runCasesOf(run.id)) {
      const moduleId = caseOf(rc.caseId)?.moduleId
      if (!moduleId || seen.has(moduleId)) continue
      seen.add(moduleId)
      db.uatFeatures.push({ runId: run.id, moduleId, state: 'OPEN' })
    }
  }

  // 3. The public workshop Fase: its UATs show the same view, its problems Bug Reporting.
  const main = db.projects[0]
  const mainCycle = db.cycles.find((cy) => cy.projectId === main?.id)
  if (!main || !mainCycle) return
  for (const run of db.runs.filter((r) => r.cycleId === mainCycle.id)) {
    run.is_public = true
    run.public_fields = [...WORKSHOP_PUBLIC.uatFields]
    run.public_intro = WORKSHOP_PUBLIC.intro
  }
  db.bugReporting.push({
    projectId: main.id,
    is_public: true,
    public_fields: [...WORKSHOP_PUBLIC.bugFields],
    public_intro: null,
    accept_reports: false,
    // The features with scenarios; the ones still being built are added (unticked) further down.
    report_features: db.modules.filter((m) => m.projectId === main.id).map((m) => m.id),
  })

  // 4. The groups (meja) of the workshop UAT, each with a table number and its people.
  const workshopRun = db.runs.find((r) => r.cycleId === mainCycle.id && r.status_code === 'ACTIVE')
  if (workshopRun) {
    const moduleIds = [
      ...new Set(
        runCasesOf(workshopRun.id)
          .map((rc) => caseOf(rc.caseId)?.moduleId)
          .filter((x): x is string => Boolean(x)),
      ),
    ]
    const split = [moduleIds.slice(0, 2), moduleIds.slice(2, 4), moduleIds.slice(4)]
    WORKSHOP_TABLES.forEach((plan, index) => {
      const ids = split[index] ?? []
      if (ids.length === 0) return
      const table: MockTable = {
        id: id(),
        projectId: main.id,
        cycleId: mainCycle.id,
        runId: workshopRun.id,
        userId: id(),
        name: plan.name,
        tableNumber: tableNumberOf(plan.name),
        moduleIds: ids,
        code: plan.code,
        validFrom: null,
        validUntil: '2099-12-31T16:59:00.000Z',
        revokedAt: null,
      }
      db.tables.push(table)
      plan.people.forEach((name, order) => {
        db.participants.push({
          id: id(),
          runId: workshopRun.id,
          tableId: table.id,
          sortOrder: order,
          name,
          userId: null,
        })
      })
    })
  }

  // 5. People who were given scenarios or recorded results take part in that UAT (Pengguna
  //    only: managers reach every UAT anyway), without a group.
  for (const run of db.runs) {
    const project = db.projects.find((p) => p.id === run.projectId)
    const runCases = runCasesOf(run.id)
    const runCaseIds = new Set(runCases.map((rc) => rc.id))
    const people = new Set<string>([
      ...runCases.map((rc) => rc.assignedTo ?? ''),
      ...db.executions.filter((e) => runCaseIds.has(e.runCaseId)).map((e) => e.testerId),
    ])
    for (const userId of [...people].filter(Boolean).sort(byNumericId)) {
      const user = db.users.find((u) => u.id === userId && u.kind !== 'TABLE')
      const tester = project?.members.some((m) => m.userId === userId && m.role === 'TESTER')
      if (!user || !tester) continue
      db.participants.push({
        id: id(),
        runId: run.id,
        tableId: null,
        sortOrder: 0,
        name: user.display_name.slice(0, 100),
        userId,
      })
    }
  }

  // 6. Migration 0016 (ADR 0020): only the people listed for a feature try it. Everyone
  //    without a group used to try every feature of their UAT, so they keep all of them as a
  //    personal assignment (an Admin narrows it later).
  for (const person of db.participants) {
    if (person.tableId !== null || person.runId === null) continue
    for (const feature of db.uatFeatures.filter((f) => f.runId === person.runId)) {
      db.featurePeople.push({ memberId: person.id, moduleId: feature.moduleId })
    }
  }
}

export function createMockDb(seed = 20261120): MockDb {
  const random = createRandom(seed)
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T
  let nextId = 100
  const id = () => String(nextId++)

  const db: MockDb = {
    currentUserId: '1',
    users: USERS.map((u) => ({ ...u })),
    projects: [],
    modules: [],
    cases: [],
    cycles: [],
    runs: [],
    runCases: [],
    executions: [],
    defects: [],
    files: [],
    phaseFeatures: [],
    uatFeatures: [],
    tables: [],
    participants: [],
    featurePeople: [],
    bugReporting: [],
    shortLinks: [],
    devItems: [],
  }

  PROJECTS.forEach((blueprint, projectIndex) => {
    const project: MockProject = {
      id: String(projectIndex + 1),
      project_code: blueprint.code,
      name: blueprint.name,
      description: blueprint.description,
      bugPrefix: blueprint.bugPrefix,
      members: MEMBERS.map((m) => ({ ...m })),
    }
    db.projects.push(project)
    const isMain = projectIndex === 0

    // Library -------------------------------------------------------------------------
    const projectCases: MockCase[] = []
    blueprint.modules.forEach((mod) => {
      const moduleRow: MockModule = {
        id: id(),
        projectId: project.id,
        module_code: mod.code,
        name: mod.name,
      }
      db.modules.push(moduleRow)
      mod.cases.forEach((template, index) => {
        const [category, title, type, priority, actor, pre, steps, expected] = template
        const version = random() < 0.25 ? 2 : 1
        const day = 1 + Math.floor(random() * 9)
        const created = iso(`2026-10-0${day}`, 10)
        const testCase: MockCase = {
          id: id(),
          projectId: project.id,
          cycleId: null,
          moduleId: moduleRow.id,
          suiteName: mod.suite,
          case_code: `UAT-${mod.code}-${String(index + 1).padStart(3, '0')}`,
          category,
          title,
          requirement_refs:
            random() < 0.6 ? `FSD-${mod.code}-${String(index + 1).padStart(2, '0')}` : null,
          priority_code: priority,
          test_type_code: type,
          actor_label: actor,
          preconditions: pre,
          steps,
          expected_result: expected,
          case_status: 'READY',
          current_version: version,
          createdBy: '2',
          updatedBy: '2',
          created_at: created,
          updated_at: version > 1 ? iso('2026-11-03', 14, 20) : created,
          revisions:
            version > 1
              ? [
                  {
                    revision_number: 1,
                    changedBy: '2',
                    change_reason: 'Versi awal',
                    changed_at: created,
                  },
                  {
                    revision_number: 2,
                    changedBy: '2',
                    change_reason: 'Hasil yang diharapkan diperjelas setelah review UAT',
                    changed_at: iso('2026-11-03', 14, 20),
                  },
                ]
              : [],
        }
        projectCases.push(testCase)
      })
    })
    // A couple of cases still in draft and one archived, to show lifecycle states.
    const draft = projectCases.at(-1)
    if (draft) draft.case_status = 'DRAFT'
    const archived = projectCases.at(-4)
    if (isMain && archived) archived.case_status = 'ARCHIVED'
    db.cases.push(...projectCases)
    const readyCases = projectCases.filter((c) => c.case_status === 'READY')

    // Planning -----------------------------------------------------------------------
    const cycle: MockCycle = {
      id: id(),
      projectId: project.id,
      cycle_code: 'SIKLUS-1-2026',
      title: 'Siklus UAT 1 - 2026',
    }
    db.cycles.push(cycle)

    const runPlans: {
      code: string
      name: string
      status: RunStatus
      start: string
      end: string | null
      build: string
      executedShare: number
      days: string[]
    }[] = isMain
      ? [
          {
            code: 'RUN-S1-20261012',
            name: 'UAT Sprint 1',
            status: 'COMPLETED',
            start: '2026-10-12',
            end: '2026-10-16',
            build: '1.0.0-rc.1',
            executedShare: 1,
            days: ['2026-10-12', '2026-10-13', '2026-10-14'],
          },
          {
            code: 'RUN-S2-20261109',
            name: 'UAT Sprint 2',
            status: 'ACTIVE',
            start: '2026-11-09',
            end: null,
            build: '1.1.0-rc.2',
            executedShare: 0.6,
            days: ['2026-11-10', '2026-11-11', '2026-11-12'],
          },
          {
            code: 'RUN-REG-20261130',
            name: 'Regresi Rilis 1.1',
            status: 'PLANNED',
            start: '2026-11-30',
            end: null,
            build: '1.1.0',
            executedShare: 0,
            days: [],
          },
        ]
      : [
          {
            code: 'RUN-S1-20261102',
            name: 'UAT Pendaftaran',
            status: 'ACTIVE',
            start: '2026-11-02',
            end: null,
            build: '0.9.0',
            executedShare: 0.75,
            days: ['2026-11-03', '2026-11-04'],
          },
        ]

    const failedExecutions: {
      exec: MockExecution
      testCase: MockCase
      run: MockRun
      retestPassed: boolean | null
    }[] = []

    runPlans.forEach((plan) => {
      const run: MockRun = {
        id: id(),
        projectId: project.id,
        cycleId: cycle.id,
        run_code: plan.code,
        name: plan.name,
        environment_name: 'STAGING',
        build_version: plan.build,
        environment_url: 'https://staging.demo.invalid',
        status_code: plan.status,
        starts_at: iso(plan.start, 8),
        ends_at: plan.end ? iso(plan.end, 17) : null,
      }
      db.runs.push(run)

      readyCases.forEach((testCase, order) => {
        const tester = order % 2 === 0 ? '3' : '4'
        const runCase: MockRunCase = {
          id: id(),
          runId: run.id,
          caseId: testCase.id,
          assignedTo: plan.status === 'PLANNED' && order % 3 === 0 ? null : tester,
          case_version: plan.status === 'COMPLETED' ? 1 : testCase.current_version,
          sort_order: order + 1,
        }
        db.runCases.push(runCase)
        if (random() >= plan.executedShare || plan.days.length === 0) return

        const roll = random()
        const first: ExecutionStatus =
          roll < 0.68 ? 'PASSED' : roll < 0.86 ? 'FAILED' : roll < 0.95 ? 'BLOCKED' : 'SKIPPED'
        const day = pick(plan.days)
        const exec: MockExecution = {
          id: id(),
          runCaseId: runCase.id,
          attempt_number: 1,
          execution_kind: 'INITIAL',
          result_status: first,
          actual_result:
            first === 'FAILED'
              ? pick(FAIL_NOTES)
              : first === 'BLOCKED'
                ? pick(BLOCK_NOTES)
                : first === 'SKIPPED'
                  ? 'Dilewati: fitur ditunda ke rilis berikutnya.'
                  : 'Sesuai hasil yang diharapkan.',
          testerId: tester,
          tested_at: iso(day, 9 + Math.floor(random() * 7), Math.floor(random() * 60)),
        }
        db.executions.push(exec)

        if (first === 'FAILED') {
          // Completed runs always retested; active runs retest about half of the failures.
          const retest = plan.status === 'COMPLETED' || random() < 0.5
          let retestPassed: boolean | null = null
          if (retest) {
            retestPassed = random() < 0.7
            db.executions.push({
              id: id(),
              runCaseId: runCase.id,
              attempt_number: 2,
              execution_kind: 'RETEST',
              result_status: retestPassed ? 'PASSED' : 'FAILED',
              actual_result: retestPassed
                ? 'Perbaikan terverifikasi; sesuai hasil yang diharapkan.'
                : 'Masih terjadi setelah perbaikan.',
              testerId: tester,
              tested_at: iso(plan.end ?? '2026-11-13', 10 + Math.floor(random() * 6)),
            })
          }
          failedExecutions.push({ exec, testCase, run, retestPassed })
        }
      })
    })

    // Defects ------------------------------------------------------------------------
    let bugNumber = 1
    const nextBugCode = () => `${project.bugPrefix}-${String(bugNumber++).padStart(4, '0')}`
    failedExecutions.forEach(({ exec, testCase, run, retestPassed }, index) => {
      const severity = SEVERITY_CYCLE[index % SEVERITY_CYCLE.length] as DefectSeverity
      const created = exec.tested_at
      const history: MockDefect['history'] = [
        { from: null, to: 'OPEN', by: exec.testerId, comment: null, at: created },
      ]
      let status = 'OPEN' as DefectStatus
      const push = (to: DefectStatus, by: string, at: string, comment: string | null = null) => {
        history.push({ from: status, to, by, comment, at })
        status = to
      }
      const later = (hours: number) =>
        new Date(new Date(created).getTime() + hours * 3_600_000).toISOString()
      if (retestPassed === true) {
        push('IN_PROGRESS', '5', later(3))
        push('FIXED', '5', later(20), 'Perbaikan dirilis ke staging.')
        push('READY_FOR_RETEST', '2', later(22))
        push('VERIFIED', exec.testerId, later(30), 'Retest lulus.')
        if (run.status_code === 'COMPLETED') push('CLOSED', '2', later(40))
      } else if (retestPassed === false) {
        push('IN_PROGRESS', '5', later(3))
        push('FIXED', '5', later(20))
        push('READY_FOR_RETEST', '2', later(22))
        push('REOPENED', exec.testerId, later(30), 'Retest masih gagal.')
      } else {
        const stage = index % 3
        if (stage >= 1) push('IN_PROGRESS', '5', later(4))
        if (stage >= 2) push('FIXED', '5', later(26), 'Menunggu deploy ke staging.')
      }
      const last = history.at(-1)
      db.defects.push({
        id: id(),
        projectId: project.id,
        moduleId: testCase.moduleId,
        // Found in a UAT: the bug belongs to that UAT's Fase.
        cycleId: run.cycleId || null,
        bug_code: nextBugCode(),
        title: `${testCase.title}: ${(exec.actual_result ?? '').replace(/\.$/, '').toLowerCase()}`,
        description: `Ditemukan saat ${run.name} pada test case ${testCase.case_code}.`,
        steps_to_reproduce: testCase.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'),
        expected_behavior: testCase.expected_result,
        actual_behavior: exec.actual_result ?? '',
        severity_code: severity,
        priority_code: PRIORITY_FOR[severity],
        status_code: status,
        source_kind: 'UAT',
        environment_name: run.environment_name,
        build_version: run.build_version,
        browser_name: index % 2 === 0 ? 'Chrome' : 'Firefox',
        fixed_in_version: status === 'VERIFIED' || status === 'CLOSED' ? run.build_version : null,
        reportedBy: exec.testerId,
        assignedTo: '5',
        created_at: created,
        updated_at: last?.at ?? created,
        executionIds: [
          exec.id,
          ...db.executions
            .filter((e) => e.runCaseId === exec.runCaseId && e.attempt_number > 1)
            .map((e) => e.id),
        ],
        history,
        comments: [
          {
            id: id(),
            authorId: '5',
            body: 'Sudah direproduksi di staging, sedang dianalisis.',
            created_at: later(2),
          },
          ...(retestPassed === false
            ? [
                {
                  id: id(),
                  authorId: exec.testerId,
                  body: 'Masih terjadi pada build terbaru, bukti terlampir di eksekusi retest.',
                  created_at: later(30),
                },
              ]
            : []),
        ],
      })
    })

    // Standalone bugs reported after UAT (no execution link).
    const standalone: [string, DefectSeverity, DefectStatus][] = isMain
      ? [
          ['Notifikasi email lamaran terkirim dua kali', 'MEDIUM', 'OPEN'],
          ['Ejaan label "Lowongan" salah pada menu ponsel', 'INFO', 'WONT_FIX'],
        ]
      : [['Tautan sertifikat di email kedaluwarsa terlalu cepat', 'LOW', 'IN_PROGRESS']]
    standalone.forEach(([title, severity, finalStatus], index) => {
      const created = iso('2026-11-14', 11 + index)
      const history: MockDefect['history'] = [
        {
          from: null,
          to: 'OPEN',
          by: '6',
          comment: 'Dilaporkan pengguna melalui kanal aduan.',
          at: created,
        },
      ]
      if (finalStatus !== 'OPEN') {
        history.push({
          from: 'OPEN',
          to: finalStatus,
          by: '2',
          comment: finalStatus === 'WONT_FIX' ? 'Akan diganti pada redesain menu.' : null,
          at: iso('2026-11-15', 9),
        })
      }
      db.defects.push({
        id: id(),
        projectId: project.id,
        moduleId: null,
        // The workshop Fase collected the main project's reports too (its public problem list).
        cycleId: isMain ? cycle.id : null,
        bug_code: nextBugCode(),
        title,
        description: 'Laporan pengguna setelah UAT (contoh fiktif).',
        steps_to_reproduce: '1. Ikuti langkah pada laporan pengguna.',
        expected_behavior: 'Sistem berjalan sesuai spesifikasi.',
        actual_behavior: title,
        severity_code: severity,
        priority_code: PRIORITY_FOR[severity],
        status_code: finalStatus,
        source_kind: 'USER_REPORT',
        environment_name: 'PRODUCTION',
        build_version: '1.0.0',
        browser_name: 'Chrome',
        fixed_in_version: null,
        reportedBy: '6',
        assignedTo: finalStatus === 'OPEN' ? null : '5',
        created_at: created,
        updated_at: history.at(-1)?.at ?? created,
        executionIds: [],
        history,
        comments: [],
      })
    })
  })

  addStructure(db, id)
  addDevelopment(db, id)
  addDemoPhotos(db, id)
  return db
}

// ---- Pengembangan (ADR 0029) -----------------------------------------------------------------

type DevSeed = [
  code: string,
  phase: string,
  feature: string,
  release: string | null,
  priority: DevPriority,
  stage: DevStage,
  status: DevStatus,
  progress: number,
  target: string | null,
  dev: number,
  followUp: string | null,
  lastUpdate: string | null,
  /** The Fitur's code; null = a new Fitur named after the row, coded with its ID. */
  featureCode: string | null,
]

/**
 * Fictitious rows for the main demo project, in the shape of the team's workbook. Each row is
 * the progress of one Fitur; Autentikasi has two rows (two releases), as in the real workbook.
 */
const DEV_ROWS: DevSeed[] = [
  [
    'DEMO-DEV-001',
    'Fase 1',
    'Autentikasi',
    'Rilis Q3-2026',
    'CRITICAL',
    'PRODUCTION',
    'PRODUCTION',
    100,
    '20 Juli 2026',
    100,
    null,
    '2026-07-20',
    'AUTH',
  ],
  [
    'DEMO-DEV-002',
    'Fase 1',
    'Lowongan Kerja',
    'Rilis Q3-2026',
    'CRITICAL',
    'PRODUCTION',
    'BUG_FIXING',
    85,
    '20 Juli 2026',
    100,
    'Perbaikan setelah UAT',
    '2026-11-20',
    'LOKER',
  ],
  [
    'DEMO-DEV-003',
    'Fase 1',
    'Profil Pencari Kerja',
    'Rilis Q3-2026',
    'HIGH',
    'DEVELOPMENT',
    'UAT',
    70,
    'Agustus 2026',
    90,
    null,
    '2026-11-20',
    'PROFIL',
  ],
  [
    'DEMO-DEV-004',
    'Fase 1',
    'Lamaran',
    'Rilis Q3-2026',
    'HIGH',
    'DEVELOPMENT',
    'QA',
    75,
    'Agustus 2026',
    90,
    null,
    '2026-11-20',
    'LAMAR',
  ],
  [
    'DEMO-DEV-005',
    'Fase 2',
    'Konsol Admin',
    'Rilis Q4-2026',
    'HIGH',
    'DEVELOPMENT',
    'QA',
    60,
    'Desember 2026',
    80,
    null,
    '2026-11-25',
    'ADM',
  ],
  [
    'DEMO-DEV-006',
    'Fase 2',
    'Notifikasi Lamaran',
    'Rilis Q4-2026',
    'HIGH',
    'DEVELOPMENT',
    'ON_PROGRESS',
    40,
    'Desember 2026',
    45,
    null,
    '2026-11-25',
    null,
  ],
  [
    'DEMO-DEV-007',
    'Fase 2',
    'Rekomendasi Lowongan',
    'Rilis Q4-2026',
    'MEDIUM',
    'DEVELOPMENT',
    'DONE_DEV',
    90,
    'Desember 2026',
    100,
    'Siap diuji tim QA',
    '2026-11-28',
    null,
  ],
  [
    'DEMO-DEV-008',
    'Fase 2',
    'Autentikasi',
    'Rilis Q4-2026',
    'HIGH',
    'DEVELOPMENT',
    'ON_PROGRESS',
    40,
    'Desember 2026',
    50,
    'Masuk dengan akun instansi',
    '2026-11-28',
    'AUTH',
  ],
  [
    'DEMO-DEV-009',
    'Fase 2',
    'Lapor Lowongan Palsu',
    'Rilis Q4-2026',
    'HIGH',
    'BACKLOG',
    'TODO',
    0,
    'Desember 2026',
    0,
    null,
    '2026-09-24',
    null,
  ],
  [
    'DEMO-DEV-010',
    'Fase 2',
    'Dasbor Publik Pasar Kerja',
    'Rilis Q4-2026',
    'MEDIUM',
    'BACKLOG',
    'ON_HOLD',
    10,
    'Desember 2026',
    10,
    'Menunggu data dari mitra',
    '2026-09-24',
    null,
  ],
  [
    'DEMO-DEV-011',
    'Fase 3',
    'Beranda Baru',
    null,
    'HIGH',
    'BACKLOG',
    'TODO',
    0,
    null,
    0,
    null,
    null,
    null,
  ],
  [
    'DEMO-DEV-012',
    'Fase 3',
    'Aplikasi Seluler',
    null,
    'MEDIUM',
    'BACKLOG',
    'TODO',
    0,
    null,
    0,
    null,
    null,
    null,
  ],
]

/** The team's own QA % and UAT %, shown until the Fitur has results of that kind. */
const DEV_TYPED_TESTS: Record<string, [qa: number, uat: number]> = {
  'DEMO-DEV-001': [100, 100],
  'DEMO-DEV-002': [90, 60],
  'DEMO-DEV-003': [100, 40],
  'DEMO-DEV-005': [50, 0],
}

/** Fitur shown in Progres Pengembangan on the demo's public home page. */
const DEV_PUBLIC = new Set([
  'AUTH',
  'LOKER',
  'PROFIL',
  'LAMAR',
  'ADM',
  'DEMO-DEV-006',
  'DEMO-DEV-007',
  'DEMO-DEV-010',
  'DEMO-DEV-012',
])

function addDevelopment(db: MockDb, id: () => string) {
  const main = db.projects[0]
  if (!main) return
  for (const row of DEV_ROWS) {
    const [code, phase, name, release, priority, stage, status, progress, target, dev] = row
    const featureCode = row[12] ?? code
    let feature = db.modules.find((m) => m.projectId === main.id && m.module_code === featureCode)
    if (!feature) {
      feature = { id: id(), projectId: main.id, module_code: featureCode, name }
      db.modules.push(feature)
    }
    feature.dev_public = DEV_PUBLIC.has(featureCode)
    db.devItems.push({
      id: id(),
      projectId: main.id,
      moduleId: feature.id,
      code,
      phase_label: phase,
      title: name,
      release_label: release,
      product_owner: 'Tim Produk',
      priority,
      stage,
      status,
      progress_pct: progress,
      dev_pct: dev,
      qa_pct: DEV_TYPED_TESTS[code]?.[0] ?? 0,
      uat_pct: DEV_TYPED_TESTS[code]?.[1] ?? 0,
      target_text: target,
      follow_up: row[10],
      last_update_on: row[11],
      updated_at: `${row[11] ?? '2026-09-24'}T03:00:00.000Z`,
    })
  }
}
