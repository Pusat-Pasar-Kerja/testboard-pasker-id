import type {
  CycleStatus,
  DefectPriority,
  DefectSeverity,
  DefectStatus,
  DevPriority,
  DevStage,
  DevStatus,
  ExecutionStatus,
  RunStatus,
  TestCaseStatus,
} from '@testboard/shared'
import {
  Archive,
  Ban,
  BadgeCheck,
  Bug,
  CalendarClock,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Circle,
  CircleCheck,
  CircleDot,
  CirclePause,
  CircleSlash,
  CircleX,
  Equal,
  Hammer,
  Inbox,
  Info,
  LoaderCircle,
  Lock,
  PencilLine,
  Play,
  Rocket,
  RotateCcw,
  SearchCheck,
  SkipForward,
  CheckCheck,
  UsersRound,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from '../ui/Badge'

type Style = { tone: Tone; icon: LucideIcon }

const EXECUTION: Record<ExecutionStatus, Style> = {
  PASSED: { tone: 'success', icon: CircleCheck },
  FAILED: { tone: 'danger', icon: CircleX },
  BLOCKED: { tone: 'warning', icon: Ban },
  NOT_RUN: { tone: 'neutral', icon: Circle },
  IN_PROGRESS: { tone: 'info', icon: LoaderCircle },
  SKIPPED: { tone: 'muted', icon: SkipForward },
}

const DEFECT_STATUS: Record<DefectStatus, Style> = {
  OPEN: { tone: 'danger', icon: CircleDot },
  IN_PROGRESS: { tone: 'info', icon: Wrench },
  FIXED: { tone: 'warning', icon: Hammer },
  READY_FOR_RETEST: { tone: 'warning', icon: RotateCcw },
  VERIFIED: { tone: 'success', icon: BadgeCheck },
  REOPENED: { tone: 'danger', icon: RotateCcw },
  CLOSED: { tone: 'neutral', icon: CheckCheck },
  WONT_FIX: { tone: 'muted', icon: CircleSlash },
}

const SEVERITY: Record<DefectSeverity, Style> = {
  CRITICAL: { tone: 'danger', icon: ChevronsUp },
  HIGH: { tone: 'danger', icon: ChevronUp },
  MEDIUM: { tone: 'warning', icon: Equal },
  LOW: { tone: 'info', icon: ChevronDown },
  INFO: { tone: 'neutral', icon: Info },
}

const DEFECT_PRIORITY: Record<DefectPriority, Style> = {
  URGENT: { tone: 'danger', icon: ChevronsUp },
  HIGH: { tone: 'warning', icon: ChevronUp },
  MEDIUM: { tone: 'neutral', icon: Equal },
  LOW: { tone: 'muted', icon: ChevronDown },
}

const CASE_STATUS: Record<TestCaseStatus, Style> = {
  DRAFT: { tone: 'neutral', icon: PencilLine },
  READY: { tone: 'brand', icon: CircleCheck },
  ARCHIVED: { tone: 'muted', icon: Archive },
}

const RUN_STATUS: Record<RunStatus, Style> = {
  PLANNED: { tone: 'neutral', icon: CalendarClock },
  ACTIVE: { tone: 'info', icon: Play },
  COMPLETED: { tone: 'success', icon: CheckCheck },
  LOCKED: { tone: 'muted', icon: Lock },
}

const CYCLE_STATUS: Record<CycleStatus, Style> = {
  PLANNED: { tone: 'neutral', icon: CalendarClock },
  ACTIVE: { tone: 'info', icon: Play },
  COMPLETED: { tone: 'success', icon: CheckCheck },
}

/** Pengembangan (ADR 0029): the workbook's stage, status and priority. */
const DEV_STAGE: Record<DevStage, Style> = {
  BACKLOG: { tone: 'neutral', icon: Inbox },
  DEVELOPMENT: { tone: 'info', icon: Hammer },
  PRODUCTION: { tone: 'success', icon: Rocket },
}

const DEV_STATUS: Record<DevStatus, Style> = {
  TODO: { tone: 'neutral', icon: Circle },
  ON_PROGRESS: { tone: 'brand', icon: Hammer },
  DONE_DEV: { tone: 'info', icon: CircleCheck },
  QA: { tone: 'info', icon: SearchCheck },
  UAT: { tone: 'info', icon: UsersRound },
  WAITING_RELEASE: { tone: 'info', icon: CalendarClock },
  ON_HOLD: { tone: 'warning', icon: CirclePause },
  BUG_FIXING: { tone: 'danger', icon: Bug },
  PRODUCTION: { tone: 'success', icon: Rocket },
}

const DEV_PRIORITY: Record<DevPriority, Style> = {
  CRITICAL: { tone: 'danger', icon: ChevronsUp },
  HIGH: { tone: 'warning', icon: ChevronUp },
  MEDIUM: { tone: 'neutral', icon: Equal },
  LOW: { tone: 'muted', icon: ChevronDown },
}

/** In the coloured rows of the public progress table: white inside and without an icon. */
const look = (style: Style, onColour = false) => (onColour ? { tone: style.tone, onColour } : style)

export function DevStageBadge({ stage, onColour }: { stage: DevStage; onColour?: boolean }) {
  const { t } = useTranslation()
  return <Badge {...look(DEV_STAGE[stage], onColour)} label={t(`codes.devStage.${stage}`)} />
}

export function DevStatusBadge({ status, onColour }: { status: DevStatus; onColour?: boolean }) {
  const { t } = useTranslation()
  return <Badge {...look(DEV_STATUS[status], onColour)} label={t(`codes.devStatus.${status}`)} />
}

export function DevPriorityBadge({
  priority,
  onColour,
}: {
  priority: DevPriority
  onColour?: boolean
}) {
  const { t } = useTranslation()
  return (
    <Badge {...look(DEV_PRIORITY[priority], onColour)} label={t(`codes.devPriority.${priority}`)} />
  )
}

export function CycleStatusBadge({ status }: { status: CycleStatus }) {
  const { t } = useTranslation()
  return <Badge {...CYCLE_STATUS[status]} label={t(`codes.cycleStatus.${status}`)} />
}

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  const { t } = useTranslation()
  return <Badge {...EXECUTION[status]} label={t(`codes.execution.${status}`)} />
}

export function DefectStatusBadge({ status }: { status: DefectStatus }) {
  const { t } = useTranslation()
  return <Badge {...DEFECT_STATUS[status]} label={t(`codes.defectStatus.${status}`)} />
}

export function SeverityBadge({ severity }: { severity: DefectSeverity }) {
  const { t } = useTranslation()
  return <Badge {...SEVERITY[severity]} label={t(`codes.severity.${severity}`)} />
}

export function DefectPriorityBadge({ priority }: { priority: DefectPriority }) {
  const { t } = useTranslation()
  return <Badge {...DEFECT_PRIORITY[priority]} label={t(`codes.defectPriority.${priority}`)} />
}

export function CaseStatusBadge({ status }: { status: TestCaseStatus }) {
  const { t } = useTranslation()
  return <Badge {...CASE_STATUS[status]} label={t(`codes.caseStatus.${status}`)} />
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const { t } = useTranslation()
  return <Badge {...RUN_STATUS[status]} label={t(`codes.runStatus.${status}`)} />
}
