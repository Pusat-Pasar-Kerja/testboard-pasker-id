import { useTranslation } from 'react-i18next'

const KNOWN_REASONS = [
  'NOT_FOUND',
  'FORBIDDEN',
  'INVALID_TRANSITION',
  'ARCHIVED',
  'NOT_READY',
  'CONFLICT',
  'VALIDATION_ERROR',
  'HAS_ACTIVITY',
  'FEATURE_IN_USE',
  'UATS_NEED_A_PHASE',
  'SELECTED',
  'REQUIRED',
  'HAS_RESULTS',
  'RUN_CLOSED',
  'RUN_LOCKED',
  'IN_USE',
  'APPLIED',
  'PERMANENT_ACCOUNT',
  'OWN_ACCOUNT',
  'PROJECT_ARCHIVED',
  'NOT_FOR_THIS_LIST',
  'NO_PROGRESS',
  'NOT_IN_A_PHASE',
  'LAST_SUPER_ADMIN',
] as const

/** The words for a skip reason; an unknown code is shown as it is. */
export function useBulkReason() {
  const { t } = useTranslation()
  return (code: string) =>
    (KNOWN_REASONS as readonly string[]).includes(code)
      ? t(`bulk.reasons.${code as (typeof KNOWN_REASONS)[number]}`)
      : code
}
