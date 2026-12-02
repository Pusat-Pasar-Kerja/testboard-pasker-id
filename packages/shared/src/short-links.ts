import { SHARE_CODE_ALPHABET } from './event.js'

/**
 * Short links for everything that is shared (ADR 0026): <site>/testboard/K7QM. Four
 * characters from an alphabet without look-alikes (no I, L, O, 0, 1) and always with a digit,
 * so a code is never a word and never one of the website's own pages. Lower case works too.
 * Secret links (account activation, password reset) use ten characters after "#", which
 * browsers never send to the server.
 */
export const SHORT_CODE_ALPHABET = SHARE_CODE_ALPHABET
export const SHORT_CODE_LENGTH = 4
export const SECRET_CODE_LENGTH = 10

export const SHORT_LINK_KINDS = ['UAT', 'BUGS', 'TABLE', 'FILE'] as const
export type ShortLinkKind = (typeof SHORT_LINK_KINDS)[number]

const CHAR = '[A-HJ-KM-NP-Z2-9]'
const SHORT_CODE = new RegExp(`^(?=[A-HJ-KM-NP-Z]*[2-9])${CHAR}{${SHORT_CODE_LENGTH}}$`)
const SECRET_CODE = new RegExp(`^${CHAR}{${SECRET_CODE_LENGTH}}$`)

/** "k7qm" -> "K7QM", or null when it cannot be a short code. */
export function shortCodeOf(text: string | null | undefined): string | null {
  const code = (text ?? '').trim().toUpperCase()
  return SHORT_CODE.test(code) ? code : null
}

/** A secret code (activation, reset), upper case, or null. */
export function secretCodeOf(text: string | null | undefined): string | null {
  const code = (text ?? '').trim().toUpperCase()
  return SECRET_CODE.test(code) ? code : null
}

/** A random code made with the given random-integer source (crypto on the server). */
export function makeShortCode(randomIndex: (max: number) => number, length = SHORT_CODE_LENGTH) {
  for (;;) {
    let code = ''
    for (let i = 0; i < length; i += 1)
      code += SHORT_CODE_ALPHABET[randomIndex(SHORT_CODE_ALPHABET.length)]
    if (length !== SHORT_CODE_LENGTH || SHORT_CODE.test(code)) return code
  }
}

/** The short link's address: the base always ends with "/". */
export const shortLinkUrl = (base: string, code: string) =>
  `${base.endsWith('/') ? base : `${base}/`}${code}`

/** The short code at the end of an address (…/testboard/K7QM), or null. */
export function shortCodeInUrl(text: string | null | undefined): string | null {
  const match = /(?:^|\/)([A-Za-z0-9]{4})\/?(?:[?#].*)?$/.exec((text ?? '').trim())
  return match ? shortCodeOf(match[1]) : null
}

/** Where a short link leads, inside the website ("publik/uat/12", "meja#246810"). */
export interface ShortLinkTargetDto {
  kind: ShortLinkKind
  path: string
}

/** A short link as staff pages show it. */
export interface ShortLinkDto {
  code: string
}

/** Why a short link cannot be opened. */
export const SHORT_LINK_PROBLEMS = ['NOT_FOUND', 'NOT_PUBLIC', 'CARD_INVALID'] as const
export type ShortLinkProblem = (typeof SHORT_LINK_PROBLEMS)[number]
