import type { BulkCreateResult, SuiteDto } from '@testboard/shared'
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { BulkAddPanel } from '../components/bulk/BulkAddPanel'
import { BulkTools } from '../components/bulk/BulkTools'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/Dialog'
import { FormAlert, SelectField, TextField } from '../components/ui/Form'
import { FormDialog } from '../components/ui/FormDialog'
import { ManyTabs, type AddMode } from '../components/ui/ManyTabs'
import { PageHeader } from '../components/ui/PageHeader'
import { Section } from '../components/ui/Section'
import { SelectAllRow, SelectBox } from '../components/ui/SelectBox'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States'
import { useToast } from '../components/ui/toast-context'
import { useCan } from '../hooks/permissions'
import { useModules, useSuites } from '../hooks/queries'
import { projectPath, useProjectCode } from '../hooks/route-state'
import { useRowSelection } from '../hooks/use-row-selection'
import type { TFunction } from 'i18next'
import { apiErrorText } from '../lib/api-errors'
import { bulkAddText } from '../lib/bulk-report'
import { ApiClientError } from '../services/api-client'
import { useDataSource } from '../services/use-data-source'
import { TeamTabs } from './MembersPage'
import { DOT } from '../lib/format'

function apiMessage(t: TFunction, error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.status === 409) return t('form.alreadyUsed')
    return error.status === 422 ? t('form.invalid') : t(`errors.${error.code}`)
  }
  return t('errors.INTERNAL_ERROR')
}

interface SuiteForm {
  name: string
  module_id: string
  reference_document: string
  reference_version: string
}

const EMPTY_SUITE: SuiteForm = {
  name: '',
  module_id: '',
  reference_document: '',
  reference_version: '',
}

const toInput = (form: SuiteForm) => ({
  name: form.name.trim(),
  module_id: form.module_id || null,
  reference_document: form.reference_document.trim() || null,
  reference_version: form.reference_version.trim() || null,
})

/** After a group changes or goes: the list, and the scenarios that show their group. */
const refreshSuites = (queryClient: QueryClient, code: string) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['suites', code] }),
    queryClient.invalidateQueries({ queryKey: ['test-cases', code] }),
  ])

/** The fields of a scenario group, for adding one and for editing one. */
function SuiteFields({
  code,
  form,
  onChange,
  nameError,
}: {
  code: string
  form: SuiteForm
  onChange: (next: SuiteForm) => void
  nameError?: string
}) {
  const { t } = useTranslation()
  const modules = useModules(code)
  return (
    <>
      <TextField
        label={t('fields.name')}
        required
        value={form.name}
        maxLength={200}
        onChange={(e) => onChange({ ...form, name: e.target.value })}
        error={nameError}
      />
      <SelectField
        label={t('fields.module')}
        value={form.module_id}
        onChange={(e) => onChange({ ...form, module_id: e.target.value })}
        options={[
          { value: '', label: t('pages.caseForm.noModule') },
          ...(modules.data ?? []).map((m) => ({
            value: m.id,
            label: `${m.module_code} - ${m.name}`,
          })),
        ]}
      />
      <TextField
        label={t('fields.referenceDocument')}
        value={form.reference_document}
        onChange={(e) => onChange({ ...form, reference_document: e.target.value })}
      />
      <TextField
        label={t('fields.referenceVersion')}
        value={form.reference_version}
        onChange={(e) => onChange({ ...form, reference_version: e.target.value })}
      />
    </>
  )
}

/** "Ubah" and "Hapus" on one scenario group (ADR 0028); its scenarios always stay. */
function SuiteActions({ code, suite }: { code: string; suite: SuiteDto }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<SuiteForm>(EMPTY_SUITE)
  const [nameError, setNameError] = useState<string>()
  const refresh = () => refreshSuites(queryClient, code)
  const save = useMutation({
    mutationFn: () => ds.updateSuite(code, suite.id, toInput(form)),
    onSuccess: async (saved) => {
      setEditing(false)
      toast.show(t('removal.suite.saved', { name: saved.name }))
      await refresh()
    },
  })
  const remove = useMutation({
    mutationFn: () => ds.deleteSuite(code, suite.id),
    onSuccess: async () => {
      setDeleting(false)
      toast.show(t('removal.suite.done', { name: suite.name }))
      await refresh()
    },
    onError: (error) => {
      setDeleting(false)
      toast.show(apiErrorText(t, error), 'error')
    },
  })
  return (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        onClick={() => {
          setForm({
            name: suite.name,
            module_id: suite.module?.id ?? '',
            reference_document: suite.reference_document ?? '',
            reference_version: suite.reference_version ?? '',
          })
          setNameError(undefined)
          setEditing(true)
        }}
        aria-label={t('removal.suite.edit', { name: suite.name })}
        title={t('removal.suite.edit', { name: suite.name })}
        className="inline-flex size-9 items-center justify-center rounded-lg text-brand-700 hover:bg-brand-50"
      >
        <Pencil aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => setDeleting(true)}
        aria-label={t('removal.suite.delete', { name: suite.name })}
        title={t('removal.suite.delete', { name: suite.name })}
        className="inline-flex size-9 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
      <FormDialog
        open={editing}
        title={t('removal.suite.editTitle', { name: suite.name })}
        submitLabel={t('actions.save')}
        busy={save.isPending}
        onSubmit={() => {
          if (!form.name.trim()) {
            setNameError(t('form.required'))
            return
          }
          save.mutate()
        }}
        onCancel={() => setEditing(false)}
      >
        <SuiteFields code={code} form={form} onChange={setForm} nameError={nameError} />
        <FormAlert message={save.isError ? apiMessage(t, save.error) : null} />
      </FormDialog>
      <ConfirmDialog
        open={deleting}
        title={t('removal.suite.title', { name: suite.name })}
        body={t('removal.suite.body')}
        confirmLabel={t('removal.suite.confirm')}
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setDeleting(false)}
      />
    </div>
  )
}

function SuitesSection({ code, manage }: { code: string; manage: boolean }) {
  const { t } = useTranslation()
  const ds = useDataSource()
  const toast = useToast()
  const queryClient = useQueryClient()
  const suites = useSuites(code)
  const [form, setForm] = useState<SuiteForm>(EMPTY_SUITE)
  // Add one group, or many at once from rows copied out of Excel or the template (ADR 0032).
  const [mode, setMode] = useState<AddMode>('one')
  const [manyBusy, setManyBusy] = useState(false)
  const list = suites.data ?? []
  // Ticking is for the roles that may delete groups (the same permission as adding them).
  const picked = useRowSelection<SuiteDto>(
    list,
    (suite) => suite.id,
    { row: (suite) => t('bulk.selectRow', { code: suite.name }), all: t('bulk.selectAll') },
    code,
  )

  const create = useMutation({
    mutationFn: () => ds.createSuite(code, toInput(form)),
    onSuccess: async (created) => {
      setForm(EMPTY_SUITE)
      await queryClient.invalidateQueries({ queryKey: ['suites', code] })
      toast.show(t('pages.projectSettings.suiteCreated', { name: created.name }))
    },
  })

  // The same report as the Add dialogs (FormDialog); the new groups show in the list above, and
  // the panel starts empty again, so nothing can be added twice.
  const addedMany = (result: BulkCreateResult) => {
    toast.show(bulkAddText(t, result))
    setMode('one')
    void queryClient.invalidateQueries({ queryKey: ['suites', code] })
  }

  return (
    <Section title={t('pages.projectSettings.suites')}>
      {suites.isPending && <LoadingState rows={3} />}
      {suites.isError && <ErrorState error={suites.error} onRetry={() => void suites.refetch()} />}
      {/* Outside the list, so the report stays when the last group is deleted. */}
      {manage && (
        <BulkTools
          noun="suites"
          ids={picked.ids}
          onClear={picked.clear}
          onChanged={() => refreshSuites(queryClient, code)}
          remove={{ run: (ids, dryRun) => ds.bulkDelete(code, 'suites', { ids, dry_run: dryRun }) }}
        />
      )}
      {suites.isSuccess && list.length === 0 && (
        <EmptyState description={t('pages.projectSettings.noSuites')} />
      )}
      {suites.isSuccess && list.length > 0 && manage && (
        <SelectAllRow selection={picked.selection} />
      )}
      {suites.isSuccess && list.length > 0 && (
        <ul className="divide-y divide-line">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
              {manage && (
                <SelectBox
                  checked={picked.selection.isSelected(s)}
                  onChange={() => picked.selection.onToggle(s)}
                  label={t('bulk.selectRow', { code: s.name })}
                />
              )}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium">{s.name}</span>
                    {s.module && (
                      <span className="text-xs text-brand-700">{s.module.module_code}</span>
                    )}
                  </p>
                  {s.reference_document && (
                    <p className="text-xs text-ink-muted">
                      {s.reference_document}
                      {s.reference_version ? `${DOT}v${s.reference_version}` : ''}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs text-ink-muted">
                  {t('pages.projectSettings.caseCount', { count: s.case_count })}
                </span>
              </div>
              {manage && <SuiteActions code={code} suite={s} />}
            </li>
          ))}
        </ul>
      )}
      {manage && (
        <div className="mt-5 space-y-4 border-t border-line pt-5">
          {/* The same two tabs as the Add dialogs, for the form under the list. */}
          <ManyTabs
            mode={mode}
            onChange={setMode}
            disabled={manyBusy || create.isPending}
            label={t('pages.projectSettings.addSuite')}
          >
            {mode === 'many' ? (
              <BulkAddPanel
                list="suites"
                run={(rows, dryRun) => ds.bulkCreate(code, 'suites', { rows, dry_run: dryRun })}
                onDone={addedMany}
                onCancel={() => setMode('one')}
                onBusy={setManyBusy}
              />
            ) : (
              <form
                onSubmit={(event: FormEvent) => {
                  event.preventDefault()
                  if (form.name.trim()) create.mutate()
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <SuiteFields code={code} form={form} onChange={setForm} />
                <div className="sm:col-span-2">
                  <FormAlert message={create.isError ? apiMessage(t, create.error) : null} />
                </div>
                <div className="sm:col-span-2 sm:flex sm:justify-end">
                  <Button
                    type="submit"
                    icon={Plus}
                    loading={create.isPending}
                    className="w-full max-sm:whitespace-normal sm:w-auto"
                  >
                    {t('pages.projectSettings.addSuite')}
                  </Button>
                </div>
              </form>
            )}
          </ManyTabs>
        </div>
      )}
    </Section>
  )
}

/**
 * Settings of a project. Features are managed in their own folders (Fase › Fitur, ADR 0028),
 * so this page keeps the scenario groups (Kelompok Skenario).
 */
export function ProjectSettingsPage() {
  const { t } = useTranslation()
  const code = useProjectCode()
  const can = useCan(code)
  return (
    <>
      <PageHeader
        title={t('nav.settings')}
        subtitle={
          can('suite.write')
            ? t('pages.projectSettings.subtitle')
            : t('pages.projectSettings.readOnly')
        }
        crumbs={[{ label: code, to: projectPath(code) }, { label: t('nav.settings') }]}
      />
      <TeamTabs code={code} />
      <div className="max-w-3xl">
        <SuitesSection code={code} manage={can('suite.write')} />
      </div>
    </>
  )
}
