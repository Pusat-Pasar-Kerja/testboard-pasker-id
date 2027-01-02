/**
 * Capitals for short interface texts: titles, menus, tabs, buttons, labels, badges and empty-state
 * titles. English uses Title Case; Indonesian follows the PUEBI rule for titles: every word starts
 * with a capital, except function words (kata tugas) that are not the first word. Sentences are
 * not labels and keep sentence case.
 *
 * Words that already carry capitals, digits or symbols (UAT, TestBoard, A4, nama@contoh.go.id,
 * s.d.) and {{placeholders}} are left exactly as written, so names keep their official spelling.
 */
export type TitleCaseLocale = 'id' | 'en'

/** Kata tugas: prepositions, conjunctions, particles and articles (PUEBI, KBBI word classes). */
const ID_MINOR = new Set([
  'di',
  'ke',
  'dari',
  'pada',
  'untuk',
  'bagi',
  'oleh',
  'dengan',
  'tentang',
  'kepada',
  'daripada',
  'terhadap',
  'dalam',
  'antara',
  'per',
  'sejak',
  'hingga',
  'sampai',
  'tanpa',
  'menurut',
  'sebagai',
  'seperti',
  'dan',
  'atau',
  'serta',
  'tetapi',
  'namun',
  'melainkan',
  'sedangkan',
  'karena',
  'agar',
  'supaya',
  'jika',
  'bila',
  'apabila',
  'kalau',
  'maupun',
  'ataupun',
  'bahwa',
  'yang',
  'sehingga',
  'meskipun',
  'walaupun',
  'pun',
  'si',
  'sang',
])

/** Articles, coordinating conjunctions and short prepositions. */
const EN_MINOR = new Set([
  'a',
  'an',
  'the',
  'and',
  'but',
  'or',
  'nor',
  'for',
  'as',
  'at',
  'by',
  'in',
  'of',
  'on',
  'per',
  'to',
  'via',
  'vs',
  'from',
  'into',
  'onto',
  'with',
  'than',
])

/** "Sign In", "Switch On": the small word belongs to the verb and is capitalised. */
const EN_PHRASAL_HEADS = new Set([
  'sign',
  'log',
  'set',
  'check',
  'turn',
  'switch',
  'fill',
  'opt',
  'zoom',
  'look',
  'pick',
  'follow',
  'start',
  'take',
  'carry',
  'clear',
  'shut',
  'hold',
  'plug',
  'top',
  'hand',
  'back',
  'sum',
  'wrap',
  'line',
  'mark',
  'roll',
  'stand',
])
const EN_PARTICLES = new Set(['in', 'on', 'up', 'out', 'off', 'over', 'down', 'back', 'through'])
/** Single letters and prefixes that cannot stand alone as a word. */
const PREFIXES = new Set([
  ...'abcdefghijklmnopqrstuvwxyz',
  'anti',
  'co',
  'inter',
  'multi',
  'non',
  'post',
  'pre',
  're',
  'semi',
  'sub',
  'un',
])

const LETTER = /\p{L}/u
/** Marks that start a new part of a label: "Fase › Fitur", "Unduh / Impor", "UAT: Desember". */
const SEPARATOR = /^[·›»/|&+=×–—:-]+$/

/** Kept as written: placeholders, acronyms and names with inner capitals, digits, addresses. */
function keep(core: string): boolean {
  return (
    core.includes('{{') ||
    /\d/.test(core) ||
    /\p{Lu}/u.test(core.slice(1)) ||
    /[@/\\_]/.test(core) ||
    /\.\p{L}/u.test(core) ||
    !LETTER.test(core)
  )
}

const capital = (word: string) => word.charAt(0).toLocaleUpperCase() + word.slice(1)

/** "signed", "logging", "switches" -> the verb of a phrasal verb ("sign in", "log out"). */
function phrasalHead(word: string): boolean {
  const stems = [
    word,
    word.replace(/(ed|ing|es|s)$/, ''),
    word.replace(/([b-df-hj-np-tv-z])\1(ed|ing)$/, '$1'),
  ]
  return stems.some((stem) => EN_PHRASAL_HEADS.has(stem))
}

interface Place {
  first: boolean
  last: boolean
  /** A later part of a hyphenated word ("masing-masing", "follow-up"). */
  joined: boolean
  previous: string
}

function caseWord(piece: string, locale: TitleCaseLocale, place: Place): string {
  // Addresses and file names stay as written: https://, nama@contoh.go.id, .xlsx.
  if (/:\/\/|@|\.\p{L}/u.test(piece)) return piece
  const match = /^([^\p{L}\p{N}{]*)(.*?)([^\p{L}\p{N}}]*)$/u.exec(piece)
  if (!match) return piece
  const [, lead = '', core = '', trail = ''] = match
  // "Build/versi": each side of the slash is a word of its own.
  if (/^\p{L}{2,}(\/\p{L}{2,})+$/u.test(core)) {
    const sides = core.split('/')
    return (
      lead +
      sides
        .map((side, n) => caseWord(side, locale, n ? { ...place, first: false } : place))
        .join('/') +
      trail
    )
  }
  if (!core || keep(core)) return piece
  const lower = core.toLocaleLowerCase()
  const minor = (locale === 'id' ? ID_MINOR : EN_MINOR).has(lower)
  let upper: boolean
  if (place.first) upper = true
  // A prefix that is not a word keeps the rest small ("E-mail", "Non-aktif").
  else if (place.joined && PREFIXES.has(place.previous)) upper = false
  else if (locale === 'en' && place.last) upper = true
  else if (locale === 'en' && EN_PARTICLES.has(lower) && phrasalHead(place.previous)) upper = true
  // PUEBI: both parts of a reduplicated word take a capital ("Masing-Masing").
  else if (place.joined) upper = locale === 'id' || !minor
  else upper = !minor
  return lead + (upper ? capital(core) : lower) + trail
}

const lettersOf = (text: string) => text.replace(/[^\p{L}]/gu, '').toLocaleLowerCase()

/** The label in Title Case (EN) or PUEBI title capitals (ID). */
export function titleCase(text: string, locale: TitleCaseLocale): string {
  const parts = text.split(/(\s+)/)
  const words = parts.flatMap((part, index) => (/\S/.test(part) ? [index] : []))
  // The last word takes a capital in English, unless the label ends with a name ("Features in
  // {{name}}"): then the small word before it stays small.
  const lastWord = words.at(-1)
  let first = true
  let previous = ''
  for (const index of words) {
    const token = parts[index] ?? ''
    if (SEPARATOR.test(token)) {
      first = true
      continue
    }
    const pieces = token.split('-')
    parts[index] = pieces
      .map((piece, n) =>
        caseWord(piece, locale, {
          first: first && n === 0,
          last: index === lastWord && n === pieces.length - 1,
          joined: n > 0,
          previous: n > 0 ? lettersOf(pieces[n - 1] ?? '') : previous,
        }),
      )
      .join('-')
    previous = lettersOf(token)
    // "UAT: Desember", "Langkah 1 — Masuk": the words after a colon or dash start again.
    first = /[:–—]$/.test(token)
  }
  return parts.join('')
}
