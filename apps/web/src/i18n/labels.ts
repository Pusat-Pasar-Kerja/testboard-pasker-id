import { titleCase, type TitleCaseLocale } from '@testboard/shared'

/**
 * Which locale texts are short labels (titles, menus, tabs, buttons, field labels, badges,
 * empty-state titles) and so take Title Case (EN) or PUEBI title capitals (ID) through
 * titleCase(). Everything else is a sentence or an explanation and keeps sentence case.
 * The locale test applies these rules to every text in both languages.
 */

/** One and many of the same text; the ending does not say what the text is. */
const PLURAL_END = /_(zero|one|two|few|many|other)$/
/** Keys that hold explanations or examples, never labels. */
const PROSE_KEY =
  /^(placeholder|hint|intro|body|description|desc|note|message|example|caption|subtitle|summary|tooltip|lead)$|(Placeholder|Hint|Intro|Body|Description|Desc|Note|Message|Example|Caption|Subtitle|Summary|Tooltip|Lead)$/
/** Groups of messages (validation, import problems): sentences, even when short. */
const MESSAGE_GROUP = /^(errors?|form|reasons?|messages?|issues?|importIssue|warnings?|validation)$/
/** What the checks found in a file and how it was made smaller, told in words. */
const MESSAGE_PATH = /^evidence\.(scan|method)\./
const MESSAGE_KEY = /^(invalid|error)|(Invalid|Error)$/
/**
 * Names that a key above would pass over: of a number, a column or a field, the chips that say why
 * two scenarios look alike, and a few on their own.
 */
const NAME_PATH = /(^|\.)(counts|cols?|fields?)\.[a-zA-Z_]+$|^similar\.reasons\./
const NAME_KEYS = new Set([
  'states.errorTitle',
  'easy.bugs.metooNote',
  'workshop.public.intro',
  'bugReporting.public.intro',
])
/** Short phrases that read as a sentence: around their values, or as a step in a checklist. */
const PHRASE_KEYS = new Set([
  'recovery.validity.remaining',
  'pages.importJob.summaryRun',
  'pages.reports.activity.show',
  'public.development.found',
  'bulk.noCode',
  'uat.setup.people',
])
/** A sentence ends with a full stop, question or exclamation mark, a colon or an ellipsis. */
const SENTENCE_END = /[.!?:;…]["'”’)\]]*\s*$/
const SENTENCE_BREAK = /[.!?]["'”’)\]]*\s+\S/
/** The title of a dialog is a title, also when it asks: "Hapus Proyek {{name}}?" */
const QUESTION_TITLE = /(^|\.)(title|[a-zA-Z]+Title)(_(one|other))?$|\.titles\.[a-zA-Z_]+$/
/** Questions put to the reader in so many words; they stay sentences. */
const QUESTION_SENTENCES = new Set(['easy.tester.title', 'guide.qr.answerTitle'])
const MAX_LABEL_WORDS = 6

/** A dialog title that ends in one question mark, however many words it has. */
export function isQuestionTitle(path: string, value: string): boolean {
  return (
    QUESTION_TITLE.test(path) &&
    !QUESTION_SENTENCES.has(path) &&
    /\?$/.test(value) &&
    !SENTENCE_BREAK.test(value)
  )
}

const words = (text: string) =>
  text
    .replace(/\{\{[^}]+\}\}/g, ' ')
    .split(/\s+/)
    .filter((word) => /\p{L}/u.test(word))

/**
 * maxWords: a translation of a label stays a label however long it gets (labels.test.ts).
 */
export function isLabelText(
  path: string,
  value: string,
  { maxWords = MAX_LABEL_WORDS }: { maxWords?: number } = {},
): boolean {
  const parts = path.replace(PLURAL_END, '').split('.')
  const key = parts.at(-1) ?? path
  // An item of a list (steps, questions) is a sentence.
  if (/\[\d+\]$/.test(key) || PHRASE_KEYS.has(parts.join('.'))) return false
  if (!NAME_PATH.test(path) && !NAME_KEYS.has(path)) {
    if (PROSE_KEY.test(key) || MESSAGE_KEY.test(key) || MESSAGE_PATH.test(path)) return false
    if (parts.some((part) => MESSAGE_GROUP.test(part))) return false
    // A text that starts in lower case is part of a sentence ("dari {{count}} masalah").
    if (/^[^\p{L}{]*\p{Ll}/u.test(value)) return false
  }
  // Counts ("{{count}} skenario uji", "+{{count}} lainnya") belong to the sentence around them.
  if (!/\p{L}/u.test(value) || /^[^\p{L}\s]*(\{\{|\d)/u.test(value)) return false
  if (SENTENCE_END.test(value) || SENTENCE_BREAK.test(value)) return false
  return words(value).length <= maxWords
}

/** Every text of a locale file with its dotted key. */
export function localeTexts(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]]
  if (Array.isArray(node)) return node.flatMap((item, i) => localeTexts(item, `${path}[${i}]`))
  if (node && typeof node === 'object')
    return Object.entries(node).flatMap(([key, value]) =>
      localeTexts(value, path ? `${path}.${key}` : key),
    )
  return []
}

/** The label as it should be written, or the text unchanged when it is not a label. */
export function labelCase(path: string, value: string, locale: TitleCaseLocale): string {
  return isLabelText(path, value) ? titleCase(value, locale) : value
}
