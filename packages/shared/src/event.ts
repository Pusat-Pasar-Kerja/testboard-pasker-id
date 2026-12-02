import { z } from 'zod'
import type { IdString } from './api.js'
import type { DefectSeverity, RunStatus } from './enums.js'
import type { ResultCounts } from './workshop.js'

/**
 * Tools for a UAT event (ADR 0024): the short link with its own preview, the Berita Acara
 * (official minutes) and the attendance list.
 */

const text = (max: number) => z.string().trim().max(max).default('')

export const minutesSignerSchema = z.object({
  /** e.g. "Pihak Penguji", "Pihak Pengembang", "Mengetahui". */
  role: text(100),
  name: z.string().trim().min(1).max(150),
  position: text(150),
  /** NIP or other staff number; empty when there is none. */
  nip: text(40),
})

export const uatMinutesSchema = z.object({
  number: text(100),
  place: text(200),
  /** The day the minutes are signed (YYYY-MM-DD); null = the UAT's last day. */
  date: z.iso.date().nullable().default(null),
  conclusion: text(5000),
  notes: text(5000),
  /** Print the ministry heading; off when printing on letterhead paper. */
  letterhead: z.boolean().default(true),
  signers: z.array(minutesSignerSchema).max(6).default([]),
})
export type UatMinutes = z.output<typeof uatMinutesSchema>
export type UatMinutesInput = z.input<typeof uatMinutesSchema>

export interface UatMinutesFeature {
  module_code: string
  name: string
  counts: ResultCounts
}

/** What the Berita Acara prints: the Admin's own fields and the figures of the UAT. */
export interface UatMinutesDto {
  minutes: UatMinutes
  project: { code: string; name: string }
  uat: {
    id: IdString
    name: string
    phase: string | null
    status_code: RunStatus
    starts_at: string | null
    ends_at: string | null
  }
  participants: number
  groups: number
  features: UatMinutesFeature[]
  totals: ResultCounts
  defects: { total: number; open: number; by_severity: Record<DefectSeverity, number> }
}

export interface UatShareDto {
  /** Short link code; null until "Bagikan" makes one. */
  code: string | null
  /** Path after the website address, e.g. "u/K7M2QX". */
  path: string | null
  /** The UAT's own preview picture; null = the website's picture is used. */
  image: { file_id: IdString; updated_at: string } | null
  is_public: boolean
}

/** The preview picture of a link: JPEG, the size every chat app shows in full. */
export const SHARE_IMAGE = { width: 1200, height: 630, maxBytes: 1_500_000 } as const

/** Short link codes: no 0/O, 1/I/L, so they can be read aloud and typed from paper. */
export const SHARE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const shareCodeSchema = z.string().regex(/^[A-HJ-KM-NP-Z2-9]{6}$/)

// ------------------------------------------------------------------- formal Indonesian dates

const UNITS = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
]

/** Numbers in words for formal documents ("terbilang"), 0 to 999 999. */
export function terbilang(n: number): string {
  const value = Math.floor(Math.abs(n))
  if (value === 0) return 'nol'
  const words = (x: number): string => {
    if (x < 12) return UNITS[x] ?? ''
    if (x < 20) return `${words(x - 10)} belas`
    if (x < 100) return `${words(Math.floor(x / 10))} puluh ${words(x % 10)}`.trim()
    if (x < 200) return `seratus ${words(x - 100)}`.trim()
    if (x < 1000) return `${words(Math.floor(x / 100))} ratus ${words(x % 100)}`.trim()
    if (x < 2000) return `seribu ${words(x - 1000)}`.trim()
    return `${words(Math.floor(x / 1000))} ribu ${words(x % 1000)}`.trim()
  }
  return words(value).replace(/\s+/g, ' ')
}

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

/** "Rabu, tanggal dua bulan Desember tahun dua ribu dua puluh enam (02-12-2026)". */
export function formalDateId(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const day = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day}, tanggal ${terbilang(d)} bulan ${MONTHS[m - 1]} tahun ${terbilang(y)} (${pad(d)}-${pad(m)}-${y})`
}

/** "2 Desember 2026", the date under the signatures. */
export function longDateId(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** What deleting a UAT did with its results (they move to "Tanpa UAT"). */
export interface UatDeleted {
  moved_results: number
  moved_scenarios: number
}

/** The short link of a group's card (ADR 0026). */
export interface GroupCardLink {
  table_id: string
  code: string
}
