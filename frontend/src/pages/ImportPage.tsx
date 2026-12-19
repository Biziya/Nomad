import { useCallback, useEffect, useState } from 'react'
import { Database, Download } from 'lucide-react'
import { useWorkspace } from '../app/workspace'
import { api, ApiError } from '../shared/api'
import { Dropdown } from '../components/Dropdown'
import { DropZone } from '../import/DropZone'
import { ImportInfo, listCodes } from '../import/ImportInfo'
import { ImportProblems } from '../import/ImportProblems'
import { LastImport } from '../import/LastImport'
import { TimesheetGrid, type Focus } from '../import/TimesheetGrid'
import {
  blockingErrors,
  cleanFixes,
  problemTarget,
  savedMessage,
  summaryLine,
  type NameFixes,
  type TimesheetImportInfo,
  type TimesheetPreview,
} from '../import/timesheet'

const steps = [
  'Download template',
  'Upload your timesheet',
  'Check the preview',
  'Save to database',
]

/**
 * Import (managers): one department timesheet. The server reads staff,
 * every day's code and the code legend from the file and shows a preview;
 * Save to database writes it all in one transaction. The file itself is
 * only read, never changed.
 */
export function ImportPage() {
  const w = useWorkspace()
  const { notify, reload } = w
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<TimesheetPreview | null>(null)
  const [failure, setFailure] = useState<string[]>([])
  const [department, setDepartment] = useState('')
  const [fixes, setFixes] = useState<NameFixes>({})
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

  function fail(error: unknown) {
    const list = error instanceof ApiError ? error.problems : []
    setFailure([(error as Error).message, ...list])
  }

  async function read(picked: File) {
    setFile(picked)
    setBusy(true)
    setFailure([])
    setPreview(null)
    setFocus(null)
    try {
      const next = await api.previewTimesheet(picked)
      setPreview(next)
      setDepartment(next.department ?? '')
      setFixes({})
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!file || !preview) return
    setBusy(true)
    setFailure([])
    try {
      const result = await api.saveTimesheet(file, department, cleanFixes(fixes))
      notify('success', savedMessage(result), 'Saved')
      setPreview(null)
      setFile(null)
      await reload(true)
      await loadLast()
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  async function undo(id: number) {
    setBusy(true)
    try {
      await api.undoTimesheet(id)
      notify('success', 'The last timesheet import was undone.', 'Undone')
      await reload(true)
      await loadLast()
    } catch (error) {
      notify('error', (error as Error).message, 'Not undone')
    } finally {
      setBusy(false)
    }
  }

  const errors = preview ? blockingErrors(preview, fixes) : []
  const imported = preview ? preview.counts.days > 0 : false
  const unsaved = w.unsaved.count
  const step = preview ? 3 : file ? 2 : 1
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
      ? 'Save or undo your unsaved changes on the other pages first.'
      : errors.length > 0
        ? 'Fix the errors in the file and upload it again.'
        : !imported
          ? 'Nobody in the file can be imported.'
          : ''

  return (
    <div className="import-page timesheet-import">
      <ol className="import-flow">
        {steps.map((s, i) => (
          <li key={s} className={i + 1 === step ? 'current' : i + 1 < step ? 'done' : ''}>
            <span>{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      <div className="import-start">
        <div className="import-actions">
          <a className="file-label inline-flex" href={api.timesheetTemplateUrl} download>
            <Download /> Download blank timesheet
          </a>
          <DropZone
            file={file}
            busy={busy}
            onFile={(f) => void read(f)}
            onRefused={(message) => {
              setFailure([message])
              setPreview(null)
            }}
          />
        </div>
        <ImportInfo
          codes={
            preview
              ? preview.codes
                  .filter((c) => c.status !== 'kept')
                  .map((c) => ({ code: c.code, mn: c.nameMn, en: c.nameEn }))
              : listCodes(w.entries)
          }
        />
      </div>
      {failure.length > 0 && (
        <div role="alert" className="import-failure">
          <strong>{failure[0]}</strong>
          {failure.length > 1 && (
            <ul>
              {failure.slice(1).map((p, i) => (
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
                onChange={setDepartment}
              />
            </label>
            <button
              type="button"
              className="primary"
              disabled={busy || !!blockedBy}
              title={blockedBy || undefined}
              onClick={() => void save()}
            >
              <Database /> Save to database
            </button>
          </div>
          {blockedBy && <p className="import-blocked">{blockedBy}</p>}
          <ImportProblems
            problems={preview.problems}
            onPick={(p) => setFocus(problemTarget(p))}
          />
          <TimesheetGrid
            preview={preview}
            fixes={fixes}
            focus={focus}
            onFix={(code, givenName, surname) =>
              setFixes((f) => ({ ...f, [code]: { givenName, surname } }))
            }
          />
        </section>
      )}
      <LastImport last={last} busy={busy} onUndo={(id) => void undo(id)} />
    </div>
  )
}
