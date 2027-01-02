import type {
  BugReportingInput,
  BugReportingSettings,
  CyclePublicInput,
  DefectReviewInput,
  ModuleRef,
  PhaseFeatureInput,
  PhaseTreeDto,
  PublicBugDto,
  PublicBugReportInput,
  PublicBugReportingDto,
  PublicDevProjectDto,
  PublicField,
  PublicReportItem,
  PublicUatDetail,
  PublicUatSummary,
  UatCreateInput,
  UatDetailDto,
  UatParticipantDto,
  UatParticipantsInput,
  UatSummaryDto,
  UatUpdateInput,
  WorkshopBoardDto,
  WorkshopBugDto,
  WorkshopBugInput,
  WorkshopCaseDto,
  WorkshopConfirmInput,
  WorkshopFeatureDto,
  WorkshopFeatureState,
  WorkshopInboxItem,
  WorkshopResultInput,
  WorkshopResultSaved,
  WorkshopSessionDto,
  RoutineRunCase,
  TableSessionMember,
  WorkshopMemberContactInput,
  WorkshopTableDto,
  WorkshopTableInput,
  WorkshopTableUpdate,
  SessionDeviceDto,
  BulkResult,
  BulkCreateInput,
  BulkCreateKind,
  BulkCreateResult,
  BulkDeleteInput,
  BulkDeleteKind,
  BulkDeleteResult,
  BulkSiteKind,
  BulkUpdateInput,
  BulkUpdateKind,
  CaseBulkInput,
  DefectImportConfigInput,
  ImportTarget,
  SimilarCasePair,
  TestCaseMergeInput,
  TestCaseMergeResult,
  DefectBulkInput,
  IssuedResetLink,
  RecoveryRequestDto,
  RecoveryRequestInput,
  RecoveryRequestUpdate,
  RecoveryStatus,
  RecoverySummary,
  ResetLinkCheck,
  ResetLinkDto,
  ResetLinkIssueInput,
  AdminProjectDto,
  AdminProjectUpdateInput,
  ProjectCreateInput,
  PublicSiteSettings,
  SiteSettingsDto,
  SiteSettingsUpdate,
  AuditFilter,
  AuditLogEntry,
  ReportExportQuery,
  ReportFilter,
  ReportOverview,
  ImportConfigInput,
  ImportJobDto,
  ImportRowDto,
  AttachedFileDto,
  EvidenceItem,
  EvidenceRef,
  EvidenceType,
  EvidenceUse,
  FileDto,
  FileFailureReason,
  FileProcessingStatus,
  AdminUserDto,
  CurrentUser,
  CycleDto,
  CycleStatus,
  ExecutionSaved,
  RecordableResult,
  RunCaseDetail,
  RunStatus,
  SimilarProblem,
  DashboardSummary,
  DefectCommentDto,
  DefectDetail,
  DefectListRow,
  DefectPriority,
  DefectSeverity,
  DefectSourceKind,
  DefectStatus,
  HealthResponse,
  Locale,
  ActivationLinkDto,
  MemberDto,
  MemberTask,
  MyTasksDto,
  ModuleDto,
  Paginated,
  ProjectSummary,
  SuiteDto,
  SystemRole,
  AccountHistoryDto,
  FeatureContentsDto,
  FeatureDeletedDto,
  PhaseContentsDto,
  PhaseDeletedDto,
  TestCaseDetail,
  TestCaseListItem,
  TestCaseListRow,
  TestCasePriority,
  TestCaseStatus,
  TestRunDetail,
  TestRunSummary,
  TestType,
  PhaseTransferInput,
  PhaseTransferResult,
  UatFeatureAssigneesInput,
  UatFeatureAssignmentDto,
} from '@testboard/shared'
import type {
  UatMinutesDto,
  UatMinutesInput,
  UatShareDto,
  PublicReportFilesDto,
  UatDeleted,
  GroupCardLink,
  ShortLinkTargetDto,
  ExportQueryInput,
  PersonalDataErased,
  PersonalDataReport,
  TransferJob,
  TransferKind,
  TransferOutcome,
  TransferPreview,
  DevFeatureDto,
  DevFeatureRecordInput,
  DevPublicColumnsDto,
  DevPublicColumnsInput,
  DevPublicInput,
  DevRowCreateInput,
  DevRowUpdateInput,
} from '@testboard/shared'
import { ApiClientError, type ApiClient } from './api-client'

/** What "Unduh" can give: one page's data, one UAT, or the whole project as a ZIP. */
export type ExportWhat = TransferKind | 'all'

export interface PageQuery {
  page?: number
  page_size?: number
}

export interface TestCaseQuery extends PageQuery {
  q?: string
  /** A Fase id, or 'none' for scenarios outside every Fase (ADR 0019). */
  cycle?: string
  module?: string
  priority?: TestCasePriority
  type?: TestType
  status?: TestCaseStatus
  /** Only scenarios with a photo in their results (ADR 0034). */
  photos?: boolean
  /** '-tested_at' = the scenario tested last comes first; by code when left out. */
  sort?: '-tested_at'
}

export interface DefectQuery extends PageQuery {
  q?: string
  /** A single status, or 'open' for every status that still needs work. */
  status?: DefectStatus | 'open'
  severity?: DefectSeverity
  priority?: DefectPriority
  /** A user id, or 'none' for unassigned bugs. */
  assigned_to?: string
  /** A cycle (phase) id, or 'none' for bugs outside any cycle. */
  cycle?: string
  /** Where it came from: a UAT, the public form, ... (one list for all of them, ADR 0033). */
  source?: DefectSourceKind
  /** A feature (module id), or 'none' for problems without a feature. */
  module?: string
}

/** Editable test case fields (mirrors the API create/update schemas). */
export interface TestCaseInput {
  case_code?: string
  /** The Fase the scenario is saved in (ADR 0019); null = not in a Fase yet. */
  cycle_id?: string | null
  module_code?: string | null
  suite_id?: string | null
  category?: string | null
  title?: string
  requirement_refs?: string | null
  priority_code?: TestCasePriority
  test_type_code?: TestType
  actor_label?: string | null
  preconditions?: string | null
  test_steps_text?: string | null
  expected_result?: string
  source_locale?: Locale
  case_status?: 'DRAFT' | 'READY'
  change_reason?: string | null
  expected_version?: number
}

export interface SuiteInput {
  name: string
  module_id?: string | null
  reference_document?: string | null
  reference_version?: string | null
}

export interface CycleInput {
  cycle_code?: string
  title?: string
  description?: string | null
  starts_on?: string | null
  ends_on?: string | null
  status_code?: CycleStatus
}

export interface RunInput {
  run_code?: string
  name?: string
  cycle_id?: string | null
  environment_name?: string | null
  build_version?: string | null
  environment_url?: string | null
}

export interface ExecutionInput {
  result_status: RecordableResult
  actual_result?: string | null
  notes?: string | null
  execution_kind?: 'RETEST' | 'RERUN'
  browser_name?: string | null
  device_name?: string | null
  operating_system?: string | null
  step_results?: { step_number: number; result_status: string; actual_result?: string | null }[]
  /** Uploaded READY files to attach to this attempt. */
  evidence?: EvidenceRef[]
}

export interface AddRunCasesResult {
  added: number
  skipped: { test_case_id: string; reason: 'NOT_FOUND' | 'NOT_READY' | 'ALREADY_IN_RUN' }[]
}

/** Bug fields for create/edit (mirrors the API schemas; edit sends only changed fields). */
export interface DefectInput {
  bug_code?: string
  title?: string
  description?: string | null
  steps_to_reproduce?: string | null
  expected_behavior?: string | null
  actual_behavior?: string | null
  module_id?: string | null
  cycle_id?: string | null
  severity_code?: DefectSeverity
  priority_code?: DefectPriority
  source_kind?: DefectSourceKind
  environment_name?: string | null
  build_version?: string | null
  browser_name?: string | null
  assigned_to?: string | null
  fixed_in_version?: string | null
  /** Create only: test attempts the bug was found in. */
  execution_ids?: string[]
  /** Edit only: the `updated_at` the form was loaded with. */
  expected_updated_at?: string
  /** Create only: uploaded READY files (or files of the attempt) to attach. */
  evidence?: EvidenceRef[]
}

export interface DefectStatusChange {
  status_code: DefectStatus
  expected_status?: DefectStatus
  comment?: string | null
  fixed_in_version?: string | null
}

export interface FileQuery extends PageQuery {
  q?: string
  type?: EvidenceType
  status?: FileProcessingStatus
  /** Where the file is used (ADR 0034): a Fase, a Fitur (or 'none'), a UAT. */
  cycle?: string
  module?: string
  run?: string
  /** In a result, a problem, a scenario, or not attached anywhere yet. */
  used?: EvidenceUse
}

export interface UploadResult {
  files: FileDto[]
  rejected: { original_filename: string; failure_reason: FileFailureReason }[]
}

export interface UploadOptions {
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
  /** Imports only: create bugs instead of test cases ("Impor Bug", ADR 0013). */
  target?: ImportTarget
}

export type FileUrlKind = 'preview' | 'thumbnail' | 'download'

export interface ImportRowQuery extends PageQuery {
  /** ok = valid without warnings, review = valid with warnings. */
  status?: 'ok' | 'review' | 'DUPLICATE' | 'ERROR' | 'IMPORTED' | 'SKIPPED'
}

/** Website role choice in the Super Admin forms (ADR 0017): NONE = a User. */
export type SystemRoleChoice = SystemRole | 'NONE'

export interface AdminUserInput {
  email: string
  display_name: string
  system_role?: SystemRoleChoice
}

/**
 * Single seam between UI and data. Screens depend on this interface only, so the same UI
 * runs against fictitious mock data (demo / Cloudflare prototype) or the real API
 * (local / VPS). `projectCode` is the `:p` segment of the API contract.
 */
export interface DataSource {
  readonly kind: 'mock' | 'http'
  getHealth(): Promise<HealthResponse>

  // Auth & profile
  /** Resolves null when nobody is signed in. */
  getCurrentUser(): Promise<CurrentUser | null>
  /** `remember` = "Selalu login di perangkat ini" (ADR 0015). */
  login(email: string, password: string, remember?: boolean): Promise<CurrentUser>
  /** Devices where the current user is signed in. */
  listMySessions(): Promise<SessionDeviceDto[]>
  /** Sign out every other device; this one stays signed in. */
  revokeOtherSessions(): Promise<void>
  logout(): Promise<void>
  updateProfile(input: { display_name?: string; preferred_locale?: Locale }): Promise<CurrentUser>
  changePassword(input: { current_password: string; new_password: string }): Promise<void>

  // Projects, members, modules, suites
  listProjects(): Promise<ProjectSummary[]>
  getProject(projectCode: string): Promise<ProjectSummary>
  listMembers(projectCode: string): Promise<MemberDto[]>
  addMember(
    projectCode: string,
    /** display_name creates the account when nobody has this e-mail yet (Admin, ADR 0017). */
    input: { email: string; display_name?: string; role_code: MemberTask },
  ): Promise<MemberDto>
  updateMember(projectCode: string, userId: string, role: MemberTask): Promise<MemberDto>
  removeMember(projectCode: string, userId: string): Promise<void>
  /** One-time link for a member who has no password yet (Admin, ADR 0018). */
  createActivationLink(projectCode: string, userId: string): Promise<ActivationLinkDto>
  listModules(projectCode: string): Promise<ModuleDto[]>
  createModule(
    projectCode: string,
    input: { module_code: string; name: string; description?: string | null },
  ): Promise<ModuleDto>
  /** Code and/or name; existing test case codes keep their old prefix. */
  updateModule(
    projectCode: string,
    moduleId: string,
    input: { module_code?: string; name?: string; description?: string | null },
  ): Promise<ModuleDto>
  listSuites(projectCode: string): Promise<SuiteDto[]>
  createSuite(projectCode: string, input: SuiteInput): Promise<SuiteDto>
  updateSuite(projectCode: string, suiteId: string, input: SuiteInput): Promise<SuiteDto>

  // Deleting (ADR 0028): every item can be deleted from its own page; evidence is kept.
  deleteSuite(projectCode: string, suiteId: string): Promise<void>
  /** What deleting a feature from one Fase ("none": Belum Masuk Fase) or from all would touch. */
  getFeatureContents(
    projectCode: string,
    moduleId: string,
    scope: string,
  ): Promise<FeatureContentsDto>
  /** Takes the Fitur out of one Fase or every Fase; it stays in Pengembangan (ADR 0030). */
  deleteModule(projectCode: string, moduleId: string, scope: string): Promise<FeatureDeletedDto>
  getPhaseContents(projectCode: string, cycleId: string): Promise<PhaseContentsDto>
  /** moveTo: another Fase, null for "Belum Masuk Fase", undefined when the Fase is empty. */
  deleteCycle(
    projectCode: string,
    cycleId: string,
    moveTo?: string | null,
  ): Promise<PhaseDeletedDto>
  /** A scenario that was never tested; one with results is archived instead. */
  deleteTestCase(projectCode: string, caseId: string): Promise<void>
  deleteDefect(projectCode: string, defectId: string): Promise<void>
  updateDefectComment(
    projectCode: string,
    defectId: string,
    commentId: string,
    body: string,
  ): Promise<DefectCommentDto>
  deleteDefectComment(projectCode: string, defectId: string, commentId: string): Promise<void>
  /** A recorded result; later attempts move up one number. */
  deleteExecution(projectCode: string, executionId: string): Promise<void>
  getUserHistory(userId: string): Promise<AccountHistoryDto>
  deleteUser(userId: string): Promise<{ mode: 'REMOVED' | 'RETIRED' }>
  /** Super Admin; the project code is typed again to confirm. */
  deleteAdminProject(projectId: string, typedCode: string): Promise<void>

  // Test cases
  listTestCases(projectCode: string, query?: TestCaseQuery): Promise<Paginated<TestCaseListRow>>
  getTestCase(projectCode: string, caseId: string): Promise<TestCaseDetail>
  createTestCase(projectCode: string, input: TestCaseInput): Promise<TestCaseListItem>
  updateTestCase(
    projectCode: string,
    caseId: string,
    input: TestCaseInput,
  ): Promise<TestCaseListItem>
  archiveTestCase(projectCode: string, caseId: string): Promise<TestCaseListItem>
  /** Status / module / priority / archive for many cases (ADR 0013). */
  bulkTestCases(projectCode: string, input: CaseBulkInput): Promise<BulkResult>
  /** Likely duplicates, most similar first (ADR 0013). */
  listSimilarCases(projectCode: string, moduleCode?: string): Promise<SimilarCasePair[]>
  /** Keep one case; the others are archived and point to it. */
  mergeTestCases(projectCode: string, input: TestCaseMergeInput): Promise<TestCaseMergeResult>
  cloneTestCase(projectCode: string, caseId: string): Promise<TestCaseListItem>
  /** "Catat Hasil" without a UAT: where the result is recorded (ADR 0021). */
  recordWithoutUat(projectCode: string, caseId: string): Promise<RoutineRunCase>

  // Cycles, runs and executions (Milestone 3)
  getDashboard(projectCode: string, filter?: { run_id?: string }): Promise<DashboardSummary>
  listCycles(projectCode: string): Promise<CycleDto[]>
  createCycle(projectCode: string, input: CycleInput): Promise<CycleDto>
  updateCycle(projectCode: string, cycleId: string, input: CycleInput): Promise<CycleDto>
  listRuns(projectCode: string): Promise<TestRunSummary[]>
  getRun(projectCode: string, runId: string): Promise<TestRunDetail>
  createRun(projectCode: string, input: RunInput): Promise<TestRunSummary>
  updateRun(projectCode: string, runId: string, input: RunInput): Promise<TestRunSummary>
  changeRunStatus(projectCode: string, runId: string, status: RunStatus): Promise<TestRunSummary>
  addRunCases(
    projectCode: string,
    runId: string,
    input: { test_case_ids: string[]; assigned_to?: string | null },
  ): Promise<AddRunCasesResult>
  removeRunCase(projectCode: string, runId: string, runCaseId: string): Promise<void>
  assignRunCases(
    projectCode: string,
    runId: string,
    input: { run_case_ids: string[]; assigned_to: string | null },
  ): Promise<{ updated: number }>
  getRunCase(projectCode: string, runCaseId: string): Promise<RunCaseDetail>
  /** Open problems this result may belong to, so the same one is not recorded twice. */
  listSimilarProblems(
    projectCode: string,
    runCaseId: string,
    text: string,
  ): Promise<SimilarProblem[]>
  /**
   * `idempotencyKey` makes a double submit create only one attempt. A result that is a problem
   * also goes into Bug Reporting; `defect` says which one (ADR 0033).
   */
  createExecution(
    projectCode: string,
    runCaseId: string,
    input: ExecutionInput,
    idempotencyKey: string,
  ): Promise<ExecutionSaved>

  // Bugs (read-only until Milestone 4)
  listDefects(projectCode: string, query?: DefectQuery): Promise<Paginated<DefectListRow>>
  getDefect(projectCode: string, defectId: string): Promise<DefectDetail>
  createDefect(
    projectCode: string,
    input: DefectInput,
    idempotencyKey: string,
  ): Promise<DefectDetail>
  updateDefect(projectCode: string, defectId: string, input: DefectInput): Promise<DefectDetail>
  /** Edit or move many bugs; refused ones are reported, not applied (ADR 0013). */
  bulkDefects(projectCode: string, input: DefectBulkInput): Promise<BulkResult>
  /**
   * Delete many items of one list (ADR 0032), each through its own delete rules; with
   * dry_run the server only reports what would happen. At most BULK_MAX ids per call.
   */
  bulkDelete(
    projectCode: string,
    kind: BulkDeleteKind,
    input: BulkDeleteInput,
  ): Promise<BulkDeleteResult>
  /** Change one field of many items of one list (ADR 0032). */
  bulkUpdate(projectCode: string, kind: BulkUpdateKind, input: BulkUpdateInput): Promise<BulkResult>
  /** Add many rows at once from a pasted or uploaded sheet (ADR 0032). */
  bulkCreate(
    projectCode: string,
    kind: BulkCreateKind,
    input: BulkCreateInput,
  ): Promise<BulkCreateResult>
  /** Projects and accounts (Administrasi): delete many, Super Admin only. */
  adminBulkDelete(kind: BulkSiteKind, input: BulkDeleteInput): Promise<BulkDeleteResult>
  /** Projects and accounts: change one field of many. */
  adminBulkUpdate(kind: BulkSiteKind, input: BulkUpdateInput): Promise<BulkResult>
  /** Add many projects at once. */
  adminBulkCreateProjects(input: BulkCreateInput): Promise<BulkCreateResult>
  changeDefectStatus(
    projectCode: string,
    defectId: string,
    change: DefectStatusChange,
  ): Promise<DefectDetail>
  addDefectComment(projectCode: string, defectId: string, body: string): Promise<DefectCommentDto>
  linkDefectExecution(
    projectCode: string,
    defectId: string,
    executionId: string,
  ): Promise<DefectDetail>
  unlinkDefectExecution(
    projectCode: string,
    defectId: string,
    executionId: string,
  ): Promise<DefectDetail>

  // Evidence (Milestone 5, ADR 0008)
  uploadFile(projectCode: string, file: File, options?: UploadOptions): Promise<UploadResult>
  getFileStatus(projectCode: string, fileId: string): Promise<FileDto>
  listFiles(projectCode: string, query?: FileQuery): Promise<Paginated<EvidenceItem>>
  deleteFile(projectCode: string, fileId: string): Promise<void>
  /** Authorized stream URL (same-origin session cookie); never a public link. */
  fileUrl(projectCode: string, fileId: string, kind: FileUrlKind): string
  attachExecutionFiles(
    projectCode: string,
    executionId: string,
    files: EvidenceRef[],
  ): Promise<AttachedFileDto[]>
  detachExecutionFile(projectCode: string, executionId: string, fileId: string): Promise<void>
  attachDefectFiles(
    projectCode: string,
    defectId: string,
    files: EvidenceRef[],
  ): Promise<DefectDetail>
  detachDefectFile(projectCode: string, defectId: string, fileId: string): Promise<DefectDetail>
  attachCaseFiles(
    projectCode: string,
    caseId: string,
    files: EvidenceRef[],
  ): Promise<AttachedFileDto[]>
  detachCaseFile(projectCode: string, caseId: string, fileId: string): Promise<void>

  // Import (Milestone 6, ADR 0009)
  uploadImport(projectCode: string, file: File, options?: UploadOptions): Promise<ImportJobDto>

  // ADR 0022: a project's data as TestBoard files, and back
  /** "Unduh": Excel, or a ZIP with the files it lists. */
  exportProjectData(
    projectCode: string,
    what: ExportWhat,
    query: ExportQueryInput,
  ): Promise<{ blob: Blob; filename: string }>
  /** "Impor": checks the file and says what would change; nothing is written yet. */
  previewImport(
    projectCode: string,
    kind: TransferKind,
    file: File,
    options: Record<string, string>,
    upload?: UploadOptions,
  ): Promise<TransferPreview>
  /**
   * "Terapkan": writes what the preview showed, re-checked against the current data. A big file
   * goes on in the background; `onProgress` then tells how many rows are done (v1.12.1).
   */
  applyImport(
    projectCode: string,
    kind: TransferKind,
    token: string,
    options: Record<string, string>,
    onProgress?: (done: number, total: number) => void,
  ): Promise<TransferOutcome>
  /** Website accounts (Super Admin). */
  exportAccounts(locale: 'id' | 'en'): Promise<{ blob: Blob; filename: string }>
  previewAccountImport(file: File, upload?: UploadOptions): Promise<TransferPreview>
  applyAccountImport(token: string): Promise<TransferOutcome>
  // ADR 0024: tools for a UAT event
  getUatMinutes(projectCode: string, uatId: string): Promise<UatMinutesDto>
  saveUatMinutes(projectCode: string, uatId: string, input: UatMinutesInput): Promise<UatMinutesDto>
  getUatShare(projectCode: string, uatId: string): Promise<UatShareDto>
  /** Makes the short link once; later calls return the same one. */
  createUatShare(projectCode: string, uatId: string): Promise<UatShareDto>
  /** The preview picture made in the browser (JPEG 1200 x 630). */
  uploadUatShareImage(projectCode: string, uatId: string, image: Blob): Promise<UatShareDto>
  /** Where an old /u/<code> link leads (public). */
  resolveShareLink(code: string): Promise<{ uat_id: string }>
  /** Where a short link …/K7QM leads (public, ADR 0026). */
  resolveShortLink(code: string): Promise<ShortLinkTargetDto>
  /** The short link of the public problem list; `create` makes it on first use. */
  getBugsShare(projectCode: string): Promise<{ code: string | null; is_public: boolean }>
  createBugsShare(projectCode: string): Promise<{ code: string | null; is_public: boolean }>
  /** Short links for the cards of a UAT's groups, one per card code. */
  groupCardLinks(projectCode: string, uatId: string): Promise<GroupCardLink[]>
  /** Delete a UAT; its results move to "Tanpa UAT" on their scenarios. */
  deleteUat(projectCode: string, uatId: string): Promise<UatDeleted>
  // ADR 0023: "Data pribadi" (Super Admin)
  searchPersonalData(email: string): Promise<PersonalDataReport>
  erasePersonalData(email: string): Promise<PersonalDataErased>
  listImports(projectCode: string, query?: PageQuery): Promise<Paginated<ImportJobDto>>
  getImport(projectCode: string, jobId: string): Promise<ImportJobDto>
  configureImport(
    projectCode: string,
    jobId: string,
    config: ImportConfigInput,
  ): Promise<ImportJobDto>
  listImportRows(
    projectCode: string,
    jobId: string,
    query?: ImportRowQuery,
  ): Promise<Paginated<ImportRowDto>>
  commitImport(projectCode: string, jobId: string): Promise<ImportJobDto>
  /** Bug imports: sheets, mapping and value maps -> preview. */
  configureDefectImport(
    projectCode: string,
    jobId: string,
    config: DefectImportConfigInput,
  ): Promise<ImportJobDto>
  deleteImport(projectCode: string, jobId: string): Promise<void>
  /** Authorized URLs: the formula-safe error CSV, or an embedded workbook image. */
  importUrl(projectCode: string, jobId: string, what: 'errors' | { image: string }): string

  // Milestone 7: reports and activity log
  getReportOverview(projectCode: string, filter: ReportFilter): Promise<ReportOverview>
  /** The finished CSV/XLSX file (fetched, so errors such as "too many rows" can be shown). */
  exportReport(
    projectCode: string,
    query: ReportExportQuery,
  ): Promise<{ blob: Blob; filename: string }>
  listAuditLogs(projectCode: string, query?: AuditQuery): Promise<Paginated<AuditLogEntry>>

  // Super Admin (ADR 0004)
  listUsers(q?: string): Promise<AdminUserDto[]>
  createUser(
    input: AdminUserInput,
  ): Promise<{ user: AdminUserDto; temporary_password: string | null }>
  updateUser(
    userId: string,
    input: {
      display_name?: string
      email?: string
      is_active?: boolean
      system_role?: SystemRoleChoice
    },
  ): Promise<AdminUserDto>

  // Admin console (ADR 0011): projects, website settings, site-wide activity
  createProject(input: ProjectCreateInput): Promise<ProjectSummary>
  listAdminProjects(): Promise<AdminProjectDto[]>
  updateAdminProject(projectId: string, input: AdminProjectUpdateInput): Promise<AdminProjectDto>
  getSiteSettings(): Promise<SiteSettingsDto>
  updateSiteSettings(input: SiteSettingsUpdate): Promise<SiteSettingsDto>
  /** Anyone, also signed out: site name, banner, default language, support contact. */
  getPublicSettings(): Promise<PublicSiteSettings>
  listSiteAuditLogs(query?: AuditQuery): Promise<Paginated<AuditLogEntry>>

  // Account recovery (ADR 0012). The first three work signed out.
  /** "Hubungi Administrator": always accepted the same way (no account discovery). */
  submitRecoveryRequest(input: RecoveryRequestInput): Promise<void>
  checkResetLink(token: string): Promise<ResetLinkCheck>
  resetPassword(input: { token: string; new_password: string }): Promise<void>
  getRecoverySummary(): Promise<RecoverySummary>
  listRecoveryRequests(status?: RecoveryStatus | 'ALL'): Promise<RecoveryRequestDto[]>
  updateRecoveryRequest(
    requestId: string,
    input: RecoveryRequestUpdate,
  ): Promise<RecoveryRequestDto>
  listResetLinks(): Promise<ResetLinkDto[]>
  /** The returned token is shown once; only its hash is stored. */
  issueResetLink(userId: string, input?: ResetLinkIssueInput): Promise<IssuedResetLink>
  revokeResetLink(userId: string): Promise<void>

  // Public pages (ADR 0016, 0019) -------------------------------------------------------
  /** Public UATs: anyone, signed out; only the fields an Admin switched on. */
  listPublicUats(): Promise<PublicUatSummary[]>
  /** `preview`: an Admin sees the page before it is published (optionally unsaved fields). */
  getPublicUat(uatId: string, preview?: PublicPreview): Promise<PublicUatDetail>
  /** Links printed before UATs existed point at a Fase: its public UAT. */
  findPublicUatOfCycle(cycleId: string): Promise<{ id: string }>
  /** Every project whose Bug Reporting is public (front page). */
  listPublicBugReporting(): Promise<PublicBugReportingDto[]>
  getPublicBugReporting(projectCode: string, preview?: boolean): Promise<PublicBugReportingDto>
  listPublicBugs(
    projectCode: string,
    query?: PublicBugQuery,
    preview?: boolean,
  ): Promise<Paginated<PublicBugDto>>
  publicFileUrl(
    projectCode: string,
    fileId: string,
    kind: 'thumbnail' | 'preview',
    preview?: boolean,
  ): string
  /** The public report form (after go-live); an Admin reviews every report first. */
  sendPublicBugReport(projectCode: string, input: PublicBugReportInput): Promise<{ received: true }>
  /** A photo or document for the public report form, with its proof (at least one is needed). */
  uploadPublicReportFile(projectCode: string, file: File): Promise<PublicReportFilesDto>
  getPublicReportFileStatus(
    projectCode: string,
    fileId: string,
    claim: string,
  ): Promise<Pick<FileDto, 'processing_status' | 'scan_status'>>

  /** Table card (meja): sign in with the 6-digit code, then Mode Mudah only. */
  joinWorkshop(code: string): Promise<WorkshopSessionDto>
  getWorkshopSession(): Promise<WorkshopSessionDto>
  updateWorkshopMembers(memberNames: string[]): Promise<WorkshopSessionDto>
  /** "Nama Saya Belum Ada": one more name at this table; a name already there is kept. */
  addWorkshopMember(name: string): Promise<WorkshopSessionDto>
  /** "Aktifkan akun saya" at the table (ADR 0018). */
  activateTableMember(memberId: string, password: string): Promise<WorkshopSessionDto>
  /** A member's own e-mail, typed once at the table (contact only, ADR 0021). */
  setTableMemberContact(
    memberId: string,
    input: WorkshopMemberContactInput,
  ): Promise<TableSessionMember>
  /** A signed-in User opens the table they are listed at, from "Tugas saya". */
  joinWorkshopAsMember(
    tableId: string,
  ): Promise<{ session: WorkshopSessionDto; member_name: string }>
  /** "Tugas saya": the signed-in person's own tables, assigned scenarios and reports. */
  getMyTasks(): Promise<MyTasksDto>
  listWorkshopCases(moduleId: string): Promise<WorkshopCaseDto[]>
  saveWorkshopResult(runCaseId: string, input: WorkshopResultInput): Promise<WorkshopResultSaved>
  listWorkshopBugs(query?: WorkshopBugQuery): Promise<WorkshopBugDto[]>
  reportWorkshopBug(input: WorkshopBugInput): Promise<{ id: string; bug_code: string }>
  confirmWorkshopBug(defectId: string, input: WorkshopConfirmInput): Promise<WorkshopBugDto>
  uploadWorkshopFile(file: File, options?: UploadOptions): Promise<UploadResult>
  getWorkshopFileStatus(fileId: string): Promise<Pick<FileDto, 'processing_status' | 'scan_status'>>
  workshopFileUrl(fileId: string, kind: 'thumbnail' | 'preview'): string

  // Fase > Fitur > Skenario (ADR 0019) ------------------------------------------------
  getPhaseTree(projectCode: string): Promise<PhaseTreeDto>
  // ---- Pengembangan (ADR 0029, ADR 0030): every Fitur with its progress rows ------------
  listDevFeatures(projectCode: string): Promise<DevFeatureDto[]>
  /** "Tambah Fitur" and "Catat di Pengembangan": all of them, or none on a clash. */
  recordDevFeatures(projectCode: string, input: DevFeatureRecordInput): Promise<DevFeatureDto[]>
  /** "Hapus Fitur": only a Fitur in no Fase and without scenarios; its problems move. */
  deleteDevFeature(projectCode: string, moduleId: string, problemsTo: string | null): Promise<void>
  /** "Tampilkan di Publik" for one Fitur or many. */
  setDevPublic(projectCode: string, input: DevPublicInput): Promise<{ changed: number }>
  /** "Atur Kolom": the columns of the public progress table (ADR 0035). */
  getDevPublicColumns(projectCode: string): Promise<DevPublicColumnsDto>
  setDevPublicColumns(
    projectCode: string,
    input: DevPublicColumnsInput,
  ): Promise<DevPublicColumnsDto>
  /** A progress row; returns its Fitur afterwards. */
  createDevRow(projectCode: string, input: DevRowCreateInput): Promise<DevFeatureDto>
  updateDevRow(projectCode: string, rowId: string, input: DevRowUpdateInput): Promise<DevFeatureDto>
  deleteDevRow(projectCode: string, rowId: string): Promise<void>
  /** Progres Pengembangan on the public home page: only the Fitur and columns switched on. */
  listPublicDevelopment(): Promise<PublicDevProjectDto[]>
  addPhaseFeature(
    projectCode: string,
    cycleId: string,
    input: PhaseFeatureInput,
  ): Promise<PhaseTreeDto>
  /** Copy or move whole feature folders to another Fase, like in Google Drive (ADR 0020). */
  transferPhaseFeatures(
    projectCode: string,
    input: PhaseTransferInput,
  ): Promise<PhaseTransferResult>

  // UAT (ADR 0019): a Pengguna gets only the UATs they take part in ------------------------
  listUats(projectCode: string): Promise<UatSummaryDto[]>
  getUat(projectCode: string, uatId: string): Promise<UatDetailDto>
  createUat(projectCode: string, input: UatCreateInput): Promise<UatDetailDto>
  updateUat(projectCode: string, uatId: string, input: UatUpdateInput): Promise<UatDetailDto>
  listUatParticipants(projectCode: string, uatId: string): Promise<UatParticipantDto[]>
  addUatParticipants(
    projectCode: string,
    uatId: string,
    input: UatParticipantsInput,
  ): Promise<UatParticipantDto[]>
  updateUatParticipant(
    projectCode: string,
    uatId: string,
    participantId: string,
    input: { name?: string; group_id?: string | null },
  ): Promise<UatParticipantDto>
  removeUatParticipant(projectCode: string, uatId: string, participantId: string): Promise<void>
  /** Who works on each feature of a UAT: groups and people (ADR 0020). */
  listUatAssignments(projectCode: string, uatId: string): Promise<UatFeatureAssignmentDto[]>
  /** The whole assignment of one feature (replaces what was there). */
  setFeatureAssignees(
    projectCode: string,
    uatId: string,
    moduleId: string,
    input: UatFeatureAssigneesInput,
  ): Promise<UatFeatureAssignmentDto>
  getWorkshopBoard(projectCode: string, uatId: string): Promise<WorkshopBoardDto>
  updateUatPublic(
    projectCode: string,
    uatId: string,
    input: CyclePublicInput,
  ): Promise<{ is_public: boolean; public_fields: PublicField[]; public_intro: string | null }>
  updateWorkshopFeature(
    projectCode: string,
    uatId: string,
    input: { module_id: string; state_code: WorkshopFeatureState },
  ): Promise<WorkshopFeatureDto[]>
  listWorkshopTables(projectCode: string, uatId: string): Promise<WorkshopTableDto[]>
  createWorkshopTable(
    projectCode: string,
    uatId: string,
    input: WorkshopTableInput,
  ): Promise<WorkshopTableDto>
  updateWorkshopTable(
    projectCode: string,
    uatId: string,
    tableId: string,
    input: WorkshopTableUpdate,
  ): Promise<WorkshopTableDto>
  deleteWorkshopTable(projectCode: string, uatId: string, tableId: string): Promise<void>
  getWorkshopSheet(projectCode: string, uatId: string, tableId: string): Promise<WorkshopSheet>
  listWorkshopInbox(projectCode: string, uatId: string): Promise<WorkshopInboxItem[]>
  reviewWorkshopBug(
    projectCode: string,
    uatId: string,
    defectId: string,
    input: DefectReviewInput,
  ): Promise<WorkshopBugDto>

  // Bug Reporting (ADR 0019) -----------------------------------------------------------
  getBugReporting(projectCode: string): Promise<BugReportingSettings>
  updateBugReporting(projectCode: string, input: BugReportingInput): Promise<BugReportingSettings>
  listPublicReports(projectCode: string): Promise<PublicReportItem[]>
  reviewPublicReport(projectCode: string, defectId: string, input: DefectReviewInput): Promise<void>
  deletePublicReport(projectCode: string, defectId: string): Promise<void>
}

export interface PublicPreview {
  fields?: PublicField[]
}

const bugPreviewQuery = (preview?: boolean) => (preview ? { preview: '1' } : {})

/** 'none' keeps an empty choice (every field off) from falling back to the saved fields. */
const previewQuery = (preview?: PublicPreview) =>
  preview
    ? {
        preview: '1',
        fields: preview.fields ? preview.fields.join(',') || 'none' : undefined,
      }
    : {}

export interface PublicBugQuery extends PageQuery {
  q?: string
  feature?: string
  status?: 'OPEN' | 'DONE' | ''
}

export interface WorkshopBugQuery {
  module?: string
  q?: string
  run_case?: string
}

export interface WorkshopSheet {
  table: WorkshopTableDto
  features: { module: ModuleRef; cases: WorkshopCaseDto[] }[]
}

export type AuditQuery = AuditFilter & PageQuery

function toQueryString(query: object = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

const p = (code: string) => `/projects/${encodeURIComponent(code)}`
const seg = (value: string) => encodeURIComponent(value)

/**
 * "Terapkan" of a big file that went on in the background (v1.12.1): asks for the job until it
 * ends. A lost answer or a short network break is asked again, since the work goes on on the
 * server either way; only a real refusal (such as "not running anymore") ends the wait early.
 */
export async function waitForImport(
  read: () => Promise<TransferJob>,
  onProgress?: (done: number, total: number) => void,
  everyMs = 2000,
): Promise<TransferOutcome> {
  let misses = 0
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, everyMs))
    let job: TransferJob
    try {
      job = await read()
      misses = 0
    } catch (error) {
      const passing = error instanceof ApiClientError && (error.status === 0 || error.status >= 500)
      misses += 1
      if (!passing || misses >= 5) throw error
      continue
    }
    onProgress?.(job.done, job.total)
    if (job.state === 'DONE' && job.outcome) return job.outcome
    if (job.state === 'FAILED') {
      const why = job.error ?? { status: 500, code: 'INTERNAL_ERROR', message: 'Import stopped' }
      throw new ApiClientError(why.status, why.code, why.message, null)
    }
  }
}

/** Real API adapter (endpoints of docs/06, implemented in apps/api). */
export function createHttpDataSource(client: ApiClient): DataSource {
  return {
    kind: 'http',
    getHealth: () => client.get('/health'),

    async getCurrentUser() {
      try {
        return await client.get<CurrentUser>('/auth/me')
      } catch (error) {
        if ((error as { status?: number }).status === 401) return null
        throw error
      }
    },
    login: async (email, password, remember = false) =>
      (await client.post<{ user: CurrentUser }>('/auth/login', { email, password, remember })).user,
    listMySessions: () => client.get('/profile/sessions'),
    revokeOtherSessions: () => client.post('/profile/sessions/revoke-others'),
    logout: () => client.post('/auth/logout'),
    updateProfile: (input) => client.patch('/profile', input),
    changePassword: (input) => client.post('/profile/change-password', input),

    listProjects: () => client.get('/projects'),
    getProject: (code) => client.get(p(code)),
    listMembers: (code) => client.get(`${p(code)}/members`),
    addMember: (code, input) => client.post(`${p(code)}/members`, input),
    createActivationLink: (code, userId) =>
      client.post(`${p(code)}/members/${seg(userId)}/activation-link`, {}),
    updateMember: (code, userId, role) =>
      client.patch(`${p(code)}/members/${seg(userId)}`, { role_code: role }),
    removeMember: (code, userId) => client.delete(`${p(code)}/members/${seg(userId)}`),
    listModules: (code) => client.get(`${p(code)}/modules`),
    createModule: (code, input) => client.post(`${p(code)}/modules`, input),
    updateModule: (code, id, input) => client.patch(`${p(code)}/modules/${seg(id)}`, input),
    listSuites: (code) => client.get(`${p(code)}/suites`),
    createSuite: (code, input) => client.post(`${p(code)}/suites`, input),
    updateSuite: (code, id, input) => client.patch(`${p(code)}/suites/${seg(id)}`, input),
    deleteSuite: (code, id) => client.delete(`${p(code)}/suites/${seg(id)}`),
    getFeatureContents: (code, id, scope) =>
      client.get(`${p(code)}/modules/${seg(id)}/contents${toQueryString({ scope })}`),
    deleteModule: (code, id, scope) =>
      client.delete(`${p(code)}/modules/${seg(id)}${toQueryString({ scope })}`),
    getPhaseContents: (code, id) => client.get(`${p(code)}/cycles/${seg(id)}/contents`),
    deleteCycle: (code, id, moveTo) =>
      client.delete(
        `${p(code)}/cycles/${seg(id)}${toQueryString({
          move_to: moveTo === undefined ? undefined : (moveTo ?? 'none'),
        })}`,
      ),
    deleteTestCase: (code, id) => client.delete(`${p(code)}/test-cases/${seg(id)}`),
    deleteDefect: (code, id) => client.delete(`${p(code)}/defects/${seg(id)}`),
    updateDefectComment: (code, defectId, commentId, body) =>
      client.patch(`${p(code)}/defects/${seg(defectId)}/comments/${seg(commentId)}`, { body }),
    deleteDefectComment: (code, defectId, commentId) =>
      client.delete(`${p(code)}/defects/${seg(defectId)}/comments/${seg(commentId)}`),
    deleteExecution: (code, id) => client.delete(`${p(code)}/executions/${seg(id)}`),
    getUserHistory: (userId) => client.get(`/admin/users/${seg(userId)}/history`),
    deleteUser: (userId) => client.delete(`/admin/users/${seg(userId)}`),
    deleteAdminProject: (projectId, typedCode) =>
      client.delete(`/admin/projects/${seg(projectId)}${toQueryString({ code: typedCode })}`),

    listTestCases: (code, query) =>
      client.get(
        `${p(code)}/test-cases${toQueryString({ ...query, photos: query?.photos ? 1 : undefined })}`,
      ),
    getTestCase: (code, id) => client.get(`${p(code)}/test-cases/${seg(id)}`),
    createTestCase: (code, input) => client.post(`${p(code)}/test-cases`, input),
    updateTestCase: (code, id, input) => client.patch(`${p(code)}/test-cases/${seg(id)}`, input),
    archiveTestCase: (code, id) => client.post(`${p(code)}/test-cases/${seg(id)}/archive`),
    bulkTestCases: (code, input) => client.post(`${p(code)}/test-cases/bulk`, input),
    listSimilarCases: (code, moduleCode) =>
      client.get(`${p(code)}/test-cases/similar${toQueryString({ module: moduleCode })}`),
    mergeTestCases: (code, input) => client.post(`${p(code)}/test-cases/merge`, input),
    cloneTestCase: (code, id) => client.post(`${p(code)}/test-cases/${seg(id)}/clone`, {}),
    recordWithoutUat: (code, id) => client.post(`${p(code)}/test-cases/${seg(id)}/routine`, {}),

    getDashboard: (code, filter) =>
      client.get(`${p(code)}/reports/summary${toQueryString(filter)}`),
    listCycles: (code) => client.get(`${p(code)}/cycles`),
    createCycle: (code, input) => client.post(`${p(code)}/cycles`, input),
    updateCycle: (code, id, input) => client.patch(`${p(code)}/cycles/${seg(id)}`, input),
    listRuns: (code) => client.get(`${p(code)}/runs`),
    getRun: (code, id) => client.get(`${p(code)}/runs/${seg(id)}`),
    createRun: (code, input) => client.post(`${p(code)}/runs`, input),
    updateRun: (code, id, input) => client.patch(`${p(code)}/runs/${seg(id)}`, input),
    changeRunStatus: (code, id, status) =>
      client.post(`${p(code)}/runs/${seg(id)}/status`, { status_code: status }),
    addRunCases: (code, id, input) => client.post(`${p(code)}/runs/${seg(id)}/cases`, input),
    removeRunCase: (code, id, runCaseId) =>
      client.delete(`${p(code)}/runs/${seg(id)}/cases/${seg(runCaseId)}`),
    assignRunCases: (code, id, input) =>
      client.patch(`${p(code)}/runs/${seg(id)}/cases/assign`, input),
    getRunCase: (code, runCaseId) => client.get(`${p(code)}/run-cases/${seg(runCaseId)}`),
    listSimilarProblems: (code, runCaseId, text) =>
      client.get(
        `${p(code)}/run-cases/${seg(runCaseId)}/similar-problems${toQueryString({ q: text })}`,
      ),
    createExecution: (code, runCaseId, input, idempotencyKey) =>
      client.post(`${p(code)}/run-cases/${seg(runCaseId)}/executions`, input, {
        'Idempotency-Key': idempotencyKey,
      }),
    listDefects: (code, query) => client.get(`${p(code)}/defects${toQueryString(query)}`),
    getDefect: (code, id) => client.get(`${p(code)}/defects/${seg(id)}`),
    createDefect: (code, input, idempotencyKey) =>
      client.post(`${p(code)}/defects`, input, { 'Idempotency-Key': idempotencyKey }),
    updateDefect: (code, id, input) => client.patch(`${p(code)}/defects/${seg(id)}`, input),
    bulkDefects: (code, input) => client.post(`${p(code)}/defects/bulk`, input),
    bulkDelete: (code, kind, input) => client.post(`${p(code)}/bulk/${seg(kind)}/delete`, input),
    bulkUpdate: (code, kind, input) => client.post(`${p(code)}/bulk/${seg(kind)}/update`, input),
    bulkCreate: (code, kind, input) => client.post(`${p(code)}/bulk/${seg(kind)}/create`, input),
    adminBulkDelete: (kind, input) => client.post(`/admin/bulk/${seg(kind)}/delete`, input),
    adminBulkUpdate: (kind, input) => client.post(`/admin/bulk/${seg(kind)}/update`, input),
    adminBulkCreateProjects: (input) => client.post('/admin/bulk/projects/create', input),
    changeDefectStatus: (code, id, change) =>
      client.post(`${p(code)}/defects/${seg(id)}/status`, change),
    addDefectComment: (code, id, body) =>
      client.post(`${p(code)}/defects/${seg(id)}/comments`, { body }),
    linkDefectExecution: (code, id, executionId) =>
      client.post(`${p(code)}/defects/${seg(id)}/executions`, { execution_id: executionId }),
    unlinkDefectExecution: (code, id, executionId) =>
      client.delete(`${p(code)}/defects/${seg(id)}/executions/${seg(executionId)}`),

    uploadFile: (code, file, options) => {
      const form = new FormData()
      form.append('files', file, file.name)
      return client.upload(`${p(code)}/files`, form, options)
    },
    getFileStatus: (code, id) => client.get(`${p(code)}/files/${seg(id)}/status`),
    listFiles: (code, query) => client.get(`${p(code)}/files${toQueryString(query)}`),
    deleteFile: (code, id) => client.delete(`${p(code)}/files/${seg(id)}`),
    fileUrl: (code, id, kind) => client.url(`${p(code)}/files/${seg(id)}/${kind}`),
    attachExecutionFiles: (code, id, files) =>
      client.post(`${p(code)}/executions/${seg(id)}/files`, { files }),
    detachExecutionFile: (code, id, fileId) =>
      client.delete(`${p(code)}/executions/${seg(id)}/files/${seg(fileId)}`),
    attachDefectFiles: (code, id, files) =>
      client.post(`${p(code)}/defects/${seg(id)}/files`, { files }),
    detachDefectFile: (code, id, fileId) =>
      client.delete(`${p(code)}/defects/${seg(id)}/files/${seg(fileId)}`),
    attachCaseFiles: (code, id, files) =>
      client.post(`${p(code)}/test-cases/${seg(id)}/files`, { files }),
    detachCaseFile: (code, id, fileId) =>
      client.delete(`${p(code)}/test-cases/${seg(id)}/files/${seg(fileId)}`),

    uploadImport: (code, file, options) => {
      const form = new FormData()
      form.append('file', file, file.name)
      const target = options?.target === 'DEFECTS' ? '?target=DEFECTS' : ''
      return client.upload(`${p(code)}/imports${target}`, form, options)
    },
    exportProjectData: async (code, what, query) => {
      const file = await client.download(
        `${p(code)}/transfer/export/${what}${toQueryString(query as Record<string, string>)}`,
      )
      return { blob: file.blob, filename: file.filename ?? `testboard-${code}-${what}.xlsx` }
    },
    previewImport: (code, kind, file, options, upload) => {
      const form = new FormData()
      form.append('file', file, file.name)
      return client.upload(
        `${p(code)}/transfer/import/${kind}/preview${toQueryString(options)}`,
        form,
        upload,
      )
    },
    applyImport: async (code, kind, token, options, onProgress) => {
      const answer = await client.post<TransferOutcome | TransferJob>(
        `${p(code)}/transfer/import/${kind}/apply`,
        { token, options },
      )
      if (!('job' in answer)) return answer
      onProgress?.(answer.done, answer.total)
      return waitForImport(
        () => client.get<TransferJob>(`${p(code)}/transfer/import/jobs/${seg(answer.job)}`),
        onProgress,
      )
    },
    exportAccounts: async (locale) => {
      const file = await client.download(`/admin/transfer/export/accounts?locale=${locale}`)
      return { blob: file.blob, filename: file.filename ?? 'testboard-akun.xlsx' }
    },
    previewAccountImport: (file, upload) => {
      const form = new FormData()
      form.append('file', file, file.name)
      return client.upload('/admin/transfer/import/accounts/preview', form, upload)
    },
    applyAccountImport: (token) =>
      client.post('/admin/transfer/import/accounts/apply', { token, options: {} }),
    getUatMinutes: (code, id) => client.get(`${p(code)}/uats/${seg(id)}/minutes`),
    saveUatMinutes: (code, id, input) => client.put(`${p(code)}/uats/${seg(id)}/minutes`, input),
    getUatShare: (code, id) => client.get(`${p(code)}/uats/${seg(id)}/share`),
    createUatShare: (code, id) => client.post(`${p(code)}/uats/${seg(id)}/share`, {}),
    uploadUatShareImage: (code, id, image) => {
      const form = new FormData()
      form.append('file', image, 'pratinjau.jpg')
      return client.upload(`${p(code)}/uats/${seg(id)}/share/image`, form)
    },
    resolveShareLink: (code) => client.get(`/public/share/${seg(code)}/target`),
    resolveShortLink: (code) => client.get(`/public/s/${seg(code)}/target`),
    getBugsShare: (code) => client.get(`${p(code)}/bug-reporting/share`),
    createBugsShare: (code) => client.post(`${p(code)}/bug-reporting/share`, {}),
    groupCardLinks: (code, id) => client.post(`${p(code)}/uats/${seg(id)}/groups/links`, {}),
    deleteUat: (code, id) => client.delete(`${p(code)}/uats/${seg(id)}`),
    searchPersonalData: (email) => client.get(`/admin/privacy${toQueryString({ email })}`),
    erasePersonalData: (email) => client.post('/admin/privacy/erase', { email, confirm: true }),
    listImports: (code, query) => client.get(`${p(code)}/imports${toQueryString(query)}`),
    getImport: (code, id) => client.get(`${p(code)}/imports/${seg(id)}`),
    configureImport: (code, id, config) =>
      client.put(`${p(code)}/imports/${seg(id)}/config`, config),
    listImportRows: (code, id, query) =>
      client.get(`${p(code)}/imports/${seg(id)}/rows${toQueryString(query)}`),
    commitImport: (code, id) => client.post(`${p(code)}/imports/${seg(id)}/commit`),
    configureDefectImport: (code, id, config) =>
      client.put(`${p(code)}/imports/${seg(id)}/config`, config),
    deleteImport: (code, id) => client.delete(`${p(code)}/imports/${seg(id)}`),
    importUrl: (code, id, what) =>
      client.url(
        what === 'errors'
          ? `${p(code)}/imports/${seg(id)}/errors.csv`
          : `${p(code)}/imports/${seg(id)}/images/${seg(what.image)}`,
      ),

    getReportOverview: (code, filter) =>
      client.get(`${p(code)}/reports/overview${toQueryString(filter)}`),
    exportReport: async (code, query) => {
      const file = await client.download(`${p(code)}/reports/export${toQueryString(query)}`)
      return {
        blob: file.blob,
        filename: file.filename ?? `testboard-${code}-${query.dataset}.${query.format}`,
      }
    },
    listAuditLogs: (code, query = {}) => client.get(`${p(code)}/audit-logs${toQueryString(query)}`),

    listUsers: (q) => client.get(`/admin/users${toQueryString({ q })}`),
    createUser: (input) => client.post('/admin/users', input),
    updateUser: (userId, input) => client.patch(`/admin/users/${seg(userId)}`, input),

    createProject: (input) => client.post('/projects', input),
    listAdminProjects: () => client.get('/admin/projects'),
    updateAdminProject: (projectId, input) =>
      client.patch(`/admin/projects/${seg(projectId)}`, input),
    getSiteSettings: () => client.get('/admin/settings'),
    updateSiteSettings: (input) => client.put('/admin/settings', input),
    getPublicSettings: () => client.get('/settings/public'),
    listSiteAuditLogs: (query = {}) => client.get(`/admin/audit-logs${toQueryString(query)}`),

    submitRecoveryRequest: async (input) => {
      await client.post('/auth/recovery-requests', input)
    },
    checkResetLink: (token) => client.post('/auth/reset-password/check', { token }),
    resetPassword: (input) => client.post('/auth/reset-password', input),
    getRecoverySummary: () => client.get('/admin/recovery-summary'),
    listRecoveryRequests: (status = 'OPEN') =>
      client.get(`/admin/recovery-requests${toQueryString({ status })}`),
    updateRecoveryRequest: (requestId, input) =>
      client.patch(`/admin/recovery-requests/${seg(requestId)}`, input),
    listResetLinks: () => client.get('/admin/reset-links'),
    issueResetLink: (userId, input = {}) =>
      client.post(`/admin/users/${seg(userId)}/reset-link`, input),
    revokeResetLink: (userId) => client.delete(`/admin/users/${seg(userId)}/reset-link`),

    listPublicUats: () => client.get('/public/uats'),
    getPublicUat: (id, preview) =>
      client.get(`/public/uats/${seg(id)}${toQueryString(previewQuery(preview))}`),
    findPublicUatOfCycle: (cycleId) => client.get(`/public/cycles/${seg(cycleId)}/uat`),
    listPublicBugReporting: () => client.get('/public/bug-reporting'),
    getPublicBugReporting: (code, preview) =>
      client.get(
        `/public/projects/${seg(code)}/bug-reporting${toQueryString(bugPreviewQuery(preview))}`,
      ),
    listPublicBugs: (code, query = {}, preview) =>
      client.get(
        `/public/projects/${seg(code)}/bugs${toQueryString({ ...query, ...bugPreviewQuery(preview) })}`,
      ),
    publicFileUrl: (code, fileId, kind, preview) =>
      client.url(
        `/public/projects/${seg(code)}/files/${seg(fileId)}/${kind}${toQueryString(bugPreviewQuery(preview))}`,
      ),
    uploadPublicReportFile: (code, file) => {
      const form = new FormData()
      form.append('files', file, file.name)
      return client.upload(`/public/projects/${seg(code)}/report-files`, form)
    },
    getPublicReportFileStatus: (code, id, claim) =>
      client.get(
        `/public/projects/${seg(code)}/report-files/${seg(id)}/status${toQueryString({ claim })}`,
      ),
    sendPublicBugReport: (code, input) =>
      client.post(`/public/projects/${seg(code)}/reports`, input),

    joinWorkshop: (code) => client.post('/workshop/join', { code }),
    getWorkshopSession: () => client.get('/workshop/session'),
    updateWorkshopMembers: (names) => client.put('/workshop/members', { member_names: names }),
    addWorkshopMember: (name) => client.post('/workshop/members', { name }),
    activateTableMember: (memberId, password) =>
      client.post(`/workshop/members/${seg(memberId)}/activate`, { password }),
    setTableMemberContact: (memberId, input) =>
      client.put(`/workshop/members/${seg(memberId)}/contact`, input),
    joinWorkshopAsMember: (tableId) => client.post('/workshop/join-member', { table_id: tableId }),
    getMyTasks: () => client.get('/me/tasks'),
    listWorkshopCases: (moduleId) => client.get(`/workshop/features/${seg(moduleId)}/cases`),
    saveWorkshopResult: (runCaseId, input) =>
      client.post(`/workshop/cases/${seg(runCaseId)}/result`, input),
    listWorkshopBugs: (query = {}) => client.get(`/workshop/bugs${toQueryString(query)}`),
    reportWorkshopBug: (input) => client.post('/workshop/bugs', input),
    confirmWorkshopBug: (id, input) => client.post(`/workshop/bugs/${seg(id)}/confirm`, input),
    uploadWorkshopFile: (file, options) => {
      const form = new FormData()
      form.append('files', file, file.name)
      return client.upload('/workshop/files', form, options)
    },
    getWorkshopFileStatus: (id) => client.get(`/workshop/files/${seg(id)}/status`),
    workshopFileUrl: (id, kind) => client.url(`/workshop/files/${seg(id)}/${kind}`),

    getPhaseTree: (code) => client.get(`${p(code)}/phases`),
    listDevFeatures: (code) => client.get(`${p(code)}/development`),
    recordDevFeatures: (code, input) => client.post(`${p(code)}/development/features`, input),
    deleteDevFeature: (code, id, problemsTo) =>
      client.delete(
        `${p(code)}/development/features/${seg(id)}${toQueryString({ problems_to: problemsTo ?? undefined })}`,
      ),
    setDevPublic: (code, input) => client.patch(`${p(code)}/development/public`, input),
    getDevPublicColumns: (code) => client.get(`${p(code)}/development/public-columns`),
    setDevPublicColumns: (code, input) =>
      client.put(`${p(code)}/development/public-columns`, input),
    createDevRow: (code, input) => client.post(`${p(code)}/development/rows`, input),
    updateDevRow: (code, id, input) =>
      client.patch(`${p(code)}/development/rows/${seg(id)}`, input),
    deleteDevRow: (code, id) => client.delete(`${p(code)}/development/rows/${seg(id)}`),
    listPublicDevelopment: () => client.get('/public/development'),
    addPhaseFeature: (code, cycleId, input) =>
      client.post(`${p(code)}/phases/${seg(cycleId)}/features`, input),
    transferPhaseFeatures: (code, input) => client.post(`${p(code)}/phases/transfer`, input),

    listUats: (code) => client.get(`${p(code)}/uats`),
    getUat: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}`),
    createUat: (code, input) => client.post(`${p(code)}/uats`, input),
    updateUat: (code, uatId, input) => client.patch(`${p(code)}/uats/${seg(uatId)}`, input),
    listUatParticipants: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}/participants`),
    addUatParticipants: (code, uatId, input) =>
      client.post(`${p(code)}/uats/${seg(uatId)}/participants`, input),
    updateUatParticipant: (code, uatId, participantId, input) =>
      client.patch(`${p(code)}/uats/${seg(uatId)}/participants/${seg(participantId)}`, input),
    removeUatParticipant: (code, uatId, participantId) =>
      client.delete(`${p(code)}/uats/${seg(uatId)}/participants/${seg(participantId)}`),
    listUatAssignments: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}/assignments`),
    setFeatureAssignees: (code, uatId, moduleId, input) =>
      client.put(`${p(code)}/uats/${seg(uatId)}/features/${seg(moduleId)}/assignees`, input),
    getWorkshopBoard: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}/board`),
    updateUatPublic: (code, uatId, input) =>
      client.put(`${p(code)}/uats/${seg(uatId)}/public`, input),
    updateWorkshopFeature: (code, uatId, input) =>
      client.put(`${p(code)}/uats/${seg(uatId)}/features`, input),
    listWorkshopTables: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}/groups`),
    createWorkshopTable: (code, uatId, input) =>
      client.post(`${p(code)}/uats/${seg(uatId)}/groups`, input),
    updateWorkshopTable: (code, uatId, tableId, input) =>
      client.patch(`${p(code)}/uats/${seg(uatId)}/groups/${seg(tableId)}`, input),
    deleteWorkshopTable: (code, uatId, tableId) =>
      client.delete(`${p(code)}/uats/${seg(uatId)}/groups/${seg(tableId)}`),
    getWorkshopSheet: (code, uatId, tableId) =>
      client.get(`${p(code)}/uats/${seg(uatId)}/groups/${seg(tableId)}/sheet`),
    listWorkshopInbox: (code, uatId) => client.get(`${p(code)}/uats/${seg(uatId)}/inbox`),
    reviewWorkshopBug: (code, uatId, defectId, input) =>
      client.post(`${p(code)}/uats/${seg(uatId)}/inbox/${seg(defectId)}`, input),

    getBugReporting: (code) => client.get(`${p(code)}/bug-reporting`),
    updateBugReporting: (code, input) => client.put(`${p(code)}/bug-reporting`, input),
    listPublicReports: (code) => client.get(`${p(code)}/bug-reporting/reports`),
    reviewPublicReport: (code, defectId, input) =>
      client.post(`${p(code)}/bug-reporting/reports/${seg(defectId)}`, input),
    deletePublicReport: (code, defectId) =>
      client.delete(`${p(code)}/bug-reporting/reports/${seg(defectId)}`),
  }
}
