import { titleCase, type TitleCaseLocale } from '@testboard/shared'

/**
 * Which locale texts are short labels (titles, menus, tabs, buttons, field labels, badges,
 * empty-state titles) and so take Title Case (EN) or PUEBI title capitals (ID) through
 * titleCase(). Everything else is a sentence or an explanation and keeps sentence case.
 * The locale test applies these rules to every text in both languages.
 */

/** Count texts ("{{count}} skenario uji") read as part of a sentence. */
const PLURAL_KEY = /_(zero|one|two|few|many|other)$/
/** Keys that hold explanations or examples, never labels. */
const PROSE_KEY =
  /^(placeholder|hint|intro|body|description|desc|note|message|example|caption|subtitle|summary|tooltip|lead)$|(Placeholder|Hint|Intro|Body|Description|Desc|Note|Message|Example|Caption|Subtitle|Summary|Tooltip|Lead)$/
/** Groups of messages (validation, file checks, import problems): sentences, even when short. */
const MESSAGE_GROUP =
  /^(errors?|form|reasons?|method|scan|messages?|issues?|importIssue|warnings?|validation)$/
const MESSAGE_KEY = /^(invalid|error)|(Invalid|Error|Errors)$/
/** The name above a number ("Tidak Valid", 3) is a label, whatever its key is called. */
const COUNT_NAME = /\.counts\.[a-zA-Z]+$/
/** Short status phrases that read as a sentence around their values. */
const PHRASE_KEYS = new Set([
  'recovery.validity.remaining',
  'pages.importJob.summaryRun',
  'bulk.noCode',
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
  const key = path.split('.').pop() ?? path
  if (PLURAL_KEY.test(key) || PROSE_KEY.test(key.replace(/\[\d+\]$/, ''))) return false
  if (/\[\d+\]$/.test(key)) return false
  if (PHRASE_KEYS.has(path)) return false
  if (MESSAGE_KEY.test(key) && !COUNT_NAME.test(path)) return false
  if (path.split('.').some((part) => MESSAGE_GROUP.test(part))) return false
  // A text that starts in lower case is part of a sentence ("dari {{count}} masalah").
  if (/^[^\p{L}{]*\p{Ll}/u.test(value)) return false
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
