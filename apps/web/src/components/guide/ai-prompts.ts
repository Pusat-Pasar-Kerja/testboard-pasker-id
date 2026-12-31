import {
  CODE_LABELS,
  DEV_ITEM_COLUMNS,
  DEV_WORKBOOK_TERMS,
  RESULT_COLUMNS,
  SCENARIO_COLUMNS,
  TRANSFER_SHEETS,
  type Locale,
  type TransferColumn,
} from '@testboard/shared'
import type { TFunction } from 'i18next'

export type PromptId = 'scenarios' | 'bug' | 'summary' | 'workbook'

export interface GuidePrompt {
  id: PromptId
  title: string
  /** What goes in and what comes out. */
  use: string
  /** Where the answer is put back. */
  where: string
  /** The prompt to copy into an AI chat app. */
  text: string
}

/** The scenario columns an AI answer fills in. Phase and feature come from the folder the file
 * is imported into; the code column stays (empty) because the import looks for it. */
const SCENARIO_KEYS = [
  'code',
  'title',
  'actor',
  'preconditions',
  'steps',
  'expected',
  'priority',
  'type',
  'category',
  'requirements',
  'status',
] as const

/** The fields of the "Laporkan Masalah" form, in its order. */
const BUG_FIELDS = [
  'title',
  'description',
  'stepsToReproduce',
  'expectedBehavior',
  'actualBehavior',
  'severity',
  'priority',
] as const

/**
 * The ready-to-copy prompts of the guide's "Memakai AI" part (ADR 0029). Column names and
 * allowed values are taken from the import definitions and the labels the app shows, so a
 * prompt always asks for exactly what TestBoard reads back, in the reader's language.
 */
export function guidePrompts(t: TFunction, locale: Locale): GuidePrompt[] {
  const header = <K extends string>(columns: readonly TransferColumn<K>[], key: K): string =>
    columns.find((column) => column.key === key)?.header[locale] ?? key
  const headers = <K extends string>(columns: readonly TransferColumn<K>[], keys: readonly K[]) =>
    keys.map((key) => header(columns, key))
  const choices = (labels: Record<string, string>) => Object.values(labels).join(', ')
  const both = (items: string[]) =>
    new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items)
  const devKeys = DEV_ITEM_COLUMNS.filter((c) => !c.readOnly && c.key !== 'feature_code').map(
    (c) => c.key,
  )
  const menu = t('transfer.menu')

  return [
    {
      id: 'scenarios',
      title: t('guide.ai.prompts.scenarios.title'),
      use: t('guide.ai.prompts.scenarios.use'),
      where: t('guide.ai.prompts.scenarios.where', {
        development: t('nav.development'),
        menu,
        import: t('transfer.importTitle.scenarios'),
      }),
      text: t('guide.ai.prompts.scenarios.text', {
        columns: headers(SCENARIO_COLUMNS, SCENARIO_KEYS).join(', '),
        code: header(SCENARIO_COLUMNS, 'code'),
        steps: header(SCENARIO_COLUMNS, 'steps'),
        expected: header(SCENARIO_COLUMNS, 'expected'),
        priority: header(SCENARIO_COLUMNS, 'priority'),
        priorities: choices(CODE_LABELS.casePriority[locale]),
        type: header(SCENARIO_COLUMNS, 'type'),
        types: choices(CODE_LABELS.testType[locale]),
        status: header(SCENARIO_COLUMNS, 'status'),
        draft: CODE_LABELS.caseStatus[locale].DRAFT,
      }),
    },
    {
      id: 'bug',
      title: t('guide.ai.prompts.bug.title'),
      use: t('guide.ai.prompts.bug.use'),
      where: t('guide.ai.prompts.bug.where', {
        bugs: t('nav.bugReporting'),
        report: t('pages.bugs.newBug'),
      }),
      text: t('guide.ai.prompts.bug.text', {
        fields: BUG_FIELDS.map((field) => `${t(`fields.${field}`)}:`).join('\n'),
        title: t('fields.title'),
        steps: t('fields.stepsToReproduce'),
        severity: t('fields.severity'),
        severities: choices(CODE_LABELS.severity[locale]),
        priority: t('fields.priority'),
        priorities: choices(CODE_LABELS.defectPriority[locale]),
      }),
    },
    {
      id: 'summary',
      title: t('guide.ai.prompts.summary.title'),
      use: t('guide.ai.prompts.summary.use', {
        sheet: TRANSFER_SHEETS.results[locale],
        file: t('transfer.items.uat'),
        personal: both(headers(RESULT_COLUMNS, ['reporter', 'reporter_email'])),
      }),
      where: t('guide.ai.prompts.summary.where'),
      text: t('guide.ai.prompts.summary.text', {
        result: header(RESULT_COLUMNS, 'result'),
        results: choices(CODE_LABELS.execution[locale]),
        testedAt: header(RESULT_COLUMNS, 'tested_at'),
        passed: CODE_LABELS.execution[locale].PASSED,
        failed: CODE_LABELS.execution[locale].FAILED,
        sheet: TRANSFER_SHEETS.results[locale],
      }),
    },
    {
      id: 'workbook',
      title: t('guide.ai.prompts.workbook.title'),
      use: t('guide.ai.prompts.workbook.use', { file: t('transfer.items.devitems') }),
      where: t('guide.ai.prompts.workbook.where', {
        development: t('nav.development'),
        menu,
        import: t('transfer.importTitle.devitems'),
      }),
      text: t('guide.ai.prompts.workbook.text', {
        columns: headers(DEV_ITEM_COLUMNS, devKeys).join(', '),
        id: header(DEV_ITEM_COLUMNS, 'code'),
        title: header(DEV_ITEM_COLUMNS, 'title'),
        stage: header(DEV_ITEM_COLUMNS, 'stage'),
        stages: choices(DEV_WORKBOOK_TERMS.stage),
        status: header(DEV_ITEM_COLUMNS, 'status'),
        statuses: choices(DEV_WORKBOOK_TERMS.status),
        priority: header(DEV_ITEM_COLUMNS, 'priority'),
        priorities: choices(DEV_WORKBOOK_TERMS.priority),
        updated: header(DEV_ITEM_COLUMNS, 'updated_on'),
        file: t('transfer.items.devitems'),
      }),
    },
  ]
}
