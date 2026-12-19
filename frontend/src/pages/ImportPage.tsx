import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Loader2, RotateCcw } from 'lucide-react'
import { useWorkspace } from '../app/workspace'
import { api } from '../shared/api'
import { Dropdown } from '../components/Dropdown'
import { DropZone } from '../import/DropZone'
import { ImportProblems } from '../import/ImportProblems'
import { LastImport } from '../import/LastImport'
import { TimesheetGrid, type Focus } from '../import/TimesheetGrid'
import { editCount } from '../import/edits'
import { getDraft } from '../import/importDraft'
import { useTimesheetImport } from '../import/useTimesheetImport'
import {
  blockingErrors,
  problemTarget,
  savedMessage,
  summaryLine,
  type TimesheetImportInfo,
} from '../import/timesheet'

const steps = [
  'Download template',
  'Upload your timesheet',
  'Check the preview',
  'Save to database',
]

/**
 * Import (managers): one department timesheet. The server reads staff,
 * every day's code and the code legend from the file and shows a preview,
 * where any cell can be corrected; the header's Save to database writes it
 * all, with the corrections, in one transaction. The file itself is only read, never
 * changed. The upload is kept while you visit other pages.
 */
export function ImportPage() {
  const w = useWorkspace()
  const { notify, reload, setImportSave } = w
  const t = useTimesheetImport()
  const { preview, department } = t
  const [focus, setFocus] = useState<Focus>(null)
  const [last, setLast] = useState<TimesheetImportInfo | null>(null)

  const loadLast = useCallback(
    () =>
      api
        .lastTimesheet()
        .then((r) => setLast(r.last))
        .catch(() => setLast(null)),
    [],
  )
  useEffect(() => void loadLast(), [loadLast])

  // Leaving the page keeps the upload; say so. (A remount on #import is not leaving.)
  useEffect(
    () => () => {
      if (getDraft() && location.hash !== '#import')
        notify(
          'warning',
          'It stays on the Import page until you save it or remove it.',
          'You have an unsaved import',
        )
    },
    [notify],
  )

  async function save() {
    const result = await t.save()
    if (!result) return
    notify('success', savedMessage(result), 'Saved')
    setFocus(null)
    await reload(true)
    await loadLast()
  }

  async function undo(id: number) {
    try {
      await api.undoTimesheet(id)
      notify('success', 'The last timesheet import was undone.', 'Undone')
      await reload(true)
      await loadLast()
    } catch (error) {
      notify('error', (error as Error).message, 'Not undone')
    }
  }

  const busy = t.busy
  const errors = preview ? blockingErrors(preview) : []
  const imported = preview ? preview.counts.days > 0 : false
  const unsaved = w.unsaved.count
  const edited = editCount(t.edits)
  const step = preview ? 3 : t.file ? 2 : 1
  const departments = preview
    ? [
        ...preview.departments,
        ...(department && !preview.departments.includes(department)
          ? [department]
          : []),
      ]
    : []
  const blockedBy = !department
    ? 'Choose the department for new people.'
    : unsaved > 0
      ? 'You have unsaved changes on other pages: Save to database saves those first.'
      : t.checking
        ? 'Checking your changes…'
        : errors.length > 0
          ? 'Fix the errors: click a cell in the preview to change it.'
          : !imported
            ? 'Nobody in the file can be imported.'
            : ''

  // The header's Save to database saves the preview once nothing blocks it.
  const saveNow = useRef(save)
  useEffect(() => {
    saveNow.current = save
  })
  const ready = !!preview && !busy && !blockedBy
  useEffect(() => {
    setImportSave({ ready, saving: busy, save: () => void saveNow.current() })
  }, [ready, busy, setImportSave])
  useEffect(() => () => setImportSave(null), [setImportSave])

  return (
    <div className="import-page timesheet-import">
      <div className="import-top">
        <ol className="import-flow">
          {steps.map((s, i) => (
            <li key={s} className={i + 1 === step ? 'current' : i + 1 < step ? 'done' : ''}>
              <span>{i + 1}</span> {s}
            </li>
          ))}
        </ol>
        <a
          className="template-link"
          href={api.timesheetTemplateUrl}
          download
          title="Download a blank timesheet for the next period"
        >
          <Download /> Excel template
        </a>
      </div>
      <div className="import-actions">
        <DropZone
          file={t.file}
          busy={busy}
          onFile={(f) => {
            setFocus(null)
            void t.read(f)
          }}
          onRefused={(message) => t.setFailure([message])}
          onRemove={t.remove}
        />
      </div>
      {t.failure.length > 0 && (
        <div role="alert" className="import-failure">
          <strong>{t.failure[0]}</strong>
          {t.failure.length > 1 && (
            <ul>
              {t.failure.slice(1).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {preview && (
        <section className="import-preview" aria-label="Preview">
          <div className="import-summary">
            <p>
              <b>{summaryLine(preview, department)}</b>
              <small>
                Sheet {preview.sheet} · allowances counted to{' '}
                {preview.countedLast.slice(8)}/{preview.countedLast.slice(5, 7)}
              </small>
            </p>
            <label>
              <span>Department for new people</span>
              <Dropdown
                className="w-[200px]"
                value={department}
                disabled={busy}
                options={departments.map((d) => ({
                  value: d,
                  label: preview.departments.includes(d) ? d : d + ' (new)',
                  text: d,
                }))}
                onChange={t.setDepartment}
              />
            </label>
          </div>
          <p className={blockedBy ? 'import-blocked' : 'import-ready'}>
            {blockedBy || 'Ready: click Save to database at the top right.'}
          </p>
          <ImportProblems
            problems={preview.problems}
            onPick={(p) => setFocus(problemTarget(p))}
          />
          <div className="import-edits">
            <span>Click a cell to change it. Your changes are saved instead of the file’s values.</span>
            {t.checking && (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="size-3.5 animate-spin" /> Checking…
              </span>
            )}
            {edited > 0 && (
              <button type="button" className="inline-flex" onClick={() => t.edit({})}>
                <RotateCcw /> Reset all {edited === 1 ? '1 change' : edited + ' changes'}
              </button>
            )}
          </div>
          <TimesheetGrid preview={preview} edits={t.edits} focus={focus} onEdit={t.edit} />
        </section>
      )}
      <LastImport last={last} busy={busy} onUndo={(id) => void undo(id)} />
    </div>
  )
}
