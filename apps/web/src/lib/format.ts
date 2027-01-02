import type { Locale } from '@testboard/shared'
import type { TFunction } from 'i18next'

/** UI timezone. API timestamps are always UTC ISO 8601; display is Asia/Jakarta (doc 10). */
export const DISPLAY_TIME_ZONE = 'Asia/Jakarta'

const INTL_LOCALE: Record<Locale, string> = { id: 'id-ID', en: 'en-GB' }

export function toLocale(language: string | undefined): Locale {
  return language === 'en' ? 'en' : 'id'
}

// Note: dateStyle/timeStyle cannot be combined with timeZoneName, so components are explicit.
/**
 * Date, time and zone ("31 Des 2099, 23.59.00 WIB"). Seconds can be left out where people read
 * a deadline rather than a record (a table card's validity: "23.59 WIB").
 */
export function formatDateTime(
  iso: string,
  locale: Locale,
  { seconds = true }: { seconds?: boolean } = {},
): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds ? { second: '2-digit' as const } : {}),
    hour12: false,
    timeZone: DISPLAY_TIME_ZONE,
    timeZoneName: 'short',
  }).format(date)
}

/** Compact date + time (no seconds, no zone) for dense tables; full value goes in a tooltip. */
export function formatShortDateTime(iso: string, locale: Locale): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date)
}

export function formatDate(iso: string, locale: Locale): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date)
}

const NBSP = String.fromCharCode(0xa0)

/**
 * Between two facts on one line ("Meja 1 · Bu Sri"). The dot stays with the fact before it, so a
 * line that wraps on a phone never starts with a dot.
 */
export const DOT = `${NBSP}· `

/** The words of a short text stay together: it moves to the next line as a whole. */
export function keepTogether(text: string): string {
  return text.replaceAll(' ', NBSP)
}

/**
 * The days something runs: "9 Nov 2026 – 12 Nov 2026", a single day once, and words for an open
 * end ("Mulai 9 Nov 2026"), since a dash followed by dots reads as text that was cut off.
 */
export function formatPeriod(
  t: TFunction,
  from: string | null | undefined,
  to: string | null | undefined,
  locale: Locale,
): string | null {
  const first = from ? keepTogether(formatDate(from, locale)) : null
  const last = to ? keepTogether(formatDate(to, locale)) : null
  if (first && last) return first === last ? first : `${first} – ${last}`
  if (first) return t('period.from', { date: first })
  if (last) return t('period.until', { date: last })
  return null
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(value)
}

/** `value` is already a percentage (0-100). */
export function formatPercent(value: number, locale: Locale, fractionDigits = 1): string {
  return (
    new Intl.NumberFormat(INTL_LOCALE[locale], {
      maximumFractionDigits: fractionDigits,
    }).format(value) + '%'
  )
}

/** File size in B/KB/MB (base 1024, as shown by operating systems). */
export function formatBytes(bytes: number, locale: Locale): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1
  return `${formatNumber(Number(value.toFixed(digits)), locale)} ${units[unit]}`
}

/** Percentage saved by compression, or null when nothing was saved. */
export function savedPercent(original: number, stored: number | null): number | null {
  if (!stored || original <= 0 || stored >= original) return null
  return Math.round((1 - stored / original) * 100)
}
