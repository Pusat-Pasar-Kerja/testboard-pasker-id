import type {
  DefectPriority,
  DefectSeverity,
  DefectStatus,
  ExecutionKind,
  ExecutionStatus,
  Locale,
  RunStatus,
  TestCasePriority,
  TestCaseStatus,
  TestType,
} from './enums.js'
import type { DevPriority, DevStage, DevStatus } from './development.js'

/**
 * Human labels for codes in server-generated files (report exports). The web UI keeps its
 * own copies in i18n `codes.*`; a web unit test checks both stay identical.
 */
export const CODE_LABELS = {
  execution: {
    id: {
      NOT_RUN: 'Belum Dicoba',
      IN_PROGRESS: 'Sedang Dicoba',
      PASSED: 'Sesuai',
      FAILED: 'Tidak Sesuai',
      BLOCKED: 'Tidak Bisa Dicoba',
      SKIPPED: 'Dilewati',
    },
    en: {
      NOT_RUN: 'Not Tried Yet',
      IN_PROGRESS: 'Being Tried',
      PASSED: 'As Expected',
      FAILED: 'Not as Expected',
      BLOCKED: 'Could Not Try',
      SKIPPED: 'Skipped',
    },
  } satisfies Record<Locale, Record<ExecutionStatus, string>>,
  executionKind: {
    id: { INITIAL: 'Percobaan Pertama', RETEST: 'Uji Ulang Setelah Perbaikan', RERUN: 'Diulang' },
    en: { INITIAL: 'First Try', RETEST: 'Retest After a Fix', RERUN: 'Repeated' },
  } satisfies Record<Locale, Record<ExecutionKind, string>>,
  defectStatus: {
    id: {
      OPEN: 'Baru Dilaporkan',
      IN_PROGRESS: 'Sedang Diperbaiki',
      FIXED: 'Sudah Diperbaiki',
      READY_FOR_RETEST: 'Siap Diuji Ulang',
      VERIFIED: 'Sudah Dicek Beres',
      REOPENED: 'Muncul Lagi',
      CLOSED: 'Selesai',
      WONT_FIX: 'Tidak Diperbaiki',
    },
    en: {
      OPEN: 'Newly Reported',
      IN_PROGRESS: 'Being Fixed',
      FIXED: 'Fixed',
      READY_FOR_RETEST: 'Ready to Retest',
      VERIFIED: 'Checked, All Good',
      REOPENED: 'Came Back',
      CLOSED: 'Done',
      WONT_FIX: "Won't Be Fixed",
    },
  } satisfies Record<Locale, Record<DefectStatus, string>>,
  severity: {
    id: { CRITICAL: 'Kritis', HIGH: 'Berat', MEDIUM: 'Sedang', LOW: 'Ringan', INFO: 'Info Saja' },
    en: {
      CRITICAL: 'Critical',
      HIGH: 'Severe',
      MEDIUM: 'Moderate',
      LOW: 'Minor',
      INFO: 'Info Only',
    },
  } satisfies Record<Locale, Record<DefectSeverity, string>>,
  defectPriority: {
    id: { URGENT: 'Segera', HIGH: 'Tinggi', MEDIUM: 'Sedang', LOW: 'Rendah' },
    en: { URGENT: 'Right Away', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' },
  } satisfies Record<Locale, Record<DefectPriority, string>>,
  casePriority: {
    id: {
      MUST_HAVE: 'Wajib',
      SHOULD_HAVE: 'Penting',
      COULD_HAVE: 'Tambahan',
      WONT_HAVE: 'Tidak Sekarang',
    },
    en: { MUST_HAVE: 'Must', SHOULD_HAVE: 'Important', COULD_HAVE: 'Extra', WONT_HAVE: 'Not Now' },
  } satisfies Record<Locale, Record<TestCasePriority, string>>,
  testType: {
    id: {
      POSITIVE: 'Positif',
      NEGATIVE: 'Negatif',
      RBAC: 'Hak Akses',
      SLA: 'Waktu Layanan (SLA)',
      UI_UX: 'Tampilan (UI/UX)',
      INTEGRATION: 'Integrasi',
      OTHER: 'Lainnya',
    },
    en: {
      POSITIVE: 'Positive',
      NEGATIVE: 'Negative',
      RBAC: 'Access Rights',
      SLA: 'Service Time (SLA)',
      UI_UX: 'Look and Feel (UI/UX)',
      INTEGRATION: 'Integration',
      OTHER: 'Other',
    },
  } satisfies Record<Locale, Record<TestType, string>>,
  caseStatus: {
    id: { DRAFT: 'Draf', READY: 'Siap Diuji', ARCHIVED: 'Diarsipkan' },
    en: { DRAFT: 'Draft', READY: 'Ready to Test', ARCHIVED: 'Archived' },
  } satisfies Record<Locale, Record<TestCaseStatus, string>>,
  runStatus: {
    id: { PLANNED: 'Direncanakan', ACTIVE: 'Berjalan', COMPLETED: 'Selesai', LOCKED: 'Dikunci' },
    en: { PLANNED: 'Planned', ACTIVE: 'Active', COMPLETED: 'Completed', LOCKED: 'Locked' },
  } satisfies Record<Locale, Record<RunStatus, string>>,
  /** Pengembangan (ADR 0029); downloads write the workbook's own words instead. */
  devStage: {
    id: { BACKLOG: 'Daftar Tunggu', DEVELOPMENT: 'Dalam Pengembangan', PRODUCTION: 'Sudah Rilis' },
    en: { BACKLOG: 'Backlog', DEVELOPMENT: 'In Development', PRODUCTION: 'Released' },
  } satisfies Record<Locale, Record<DevStage, string>>,
  devStatus: {
    id: {
      TODO: 'Belum Dimulai',
      ON_PROGRESS: 'Sedang Dikerjakan',
      DONE_DEV: 'Selesai Dikembangkan',
      QA: 'Tahap QA',
      UAT: 'Tahap UAT',
      WAITING_RELEASE: 'Menunggu Rilis',
      ON_HOLD: 'Ditunda',
      BUG_FIXING: 'Perbaikan Bug',
      PRODUCTION: 'Sudah Rilis',
    },
    en: {
      TODO: 'Not Started',
      ON_PROGRESS: 'In Progress',
      DONE_DEV: 'Development Done',
      QA: 'In QA',
      UAT: 'In UAT',
      WAITING_RELEASE: 'Waiting for Release',
      ON_HOLD: 'On Hold',
      BUG_FIXING: 'Bug Fixing',
      PRODUCTION: 'Released',
    },
  } satisfies Record<Locale, Record<DevStatus, string>>,
  devPriority: {
    id: { CRITICAL: 'Kritis', HIGH: 'Tinggi', MEDIUM: 'Sedang', LOW: 'Rendah' },
    en: { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' },
  } satisfies Record<Locale, Record<DevPriority, string>>,
} as const

export type CodeGroup = keyof typeof CODE_LABELS

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/**
 * The code behind a label in either language, or the code itself ("Tidak sesuai", "Not as
 * expected" and "FAILED" all give FAILED). Used to read downloaded files back in; null when
 * nothing matches.
 */
export function codeFromLabel(group: CodeGroup, text: string | null | undefined): string | null {
  if (!text?.trim()) return null
  const wanted = plain(text)
  for (const labels of Object.values(CODE_LABELS[group]) as Record<string, string>[]) {
    for (const [code, label] of Object.entries(labels)) {
      if (plain(label) === wanted || plain(code) === wanted) return code
    }
  }
  return null
}

/** Label for a code; unknown codes are returned unchanged so data is never hidden. */
export function codeLabel(
  group: CodeGroup,
  code: string | null | undefined,
  locale: Locale,
): string {
  if (!code) return ''
  const labels = CODE_LABELS[group][locale] as Record<string, string>
  return labels[code] ?? code
}
