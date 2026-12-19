import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../shared/api'
import { editCount, type Edits } from './edits'
import { clearDraft, restoreDraft, saveDraft } from './importDraft'
import type { TimesheetPreview, TimesheetSaveResult } from './timesheet'

/** How long typing may pause before the preview is checked again. */
const recheckAfter = 300

/**
 * The upload, its preview and the user's edits, kept in the import draft
 * (importDraft.ts) so they outlive the page. Every edit is checked again on
 * the server: errors, warnings, totals and the Save button follow it.
 */
export function useTimesheetImport() {
  const [start] = useState(restoreDraft)
  const [file, setFile] = useState<File | null>(start?.file ?? null)
  const [preview, setPreview] = useState<TimesheetPreview | null>(
    start?.preview ?? null,
  )
  const [edits, setEdits] = useState<Edits>(start?.edits ?? {})
  const [department, setDepartment] = useState(start?.department ?? '')
  const [busy, setBusy] = useState(false)
  // A kept draft with edits is checked again once the page opens.
  const [checking, setChecking] = useState(
    () => !!start && editCount(start.edits) > 0,
  )
  const [failure, setFailure] = useState<string[]>([])
  const asked = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (file && preview) saveDraft({ file, preview, edits, department })
  }, [file, preview, edits, department])

  function fail(error: unknown) {
    const list = error instanceof ApiError ? error.problems : []
    setFailure([(error as Error).message, ...list])
  }

  async function run(n: number, picked: File, next: Edits) {
    try {
      const checked = await api.previewTimesheet(picked, next)
      if (n === asked.current) {
        setPreview(checked)
        setFailure([])
      }
    } catch (error) {
      if (n === asked.current) fail(error)
    } finally {
      if (n === asked.current) setChecking(false)
    }
  }

  function recheck(next: Edits) {
    if (!file) return
    const picked = file
    window.clearTimeout(timer.current)
    const n = ++asked.current
    setChecking(true)
    timer.current = window.setTimeout(() => void run(n, picked, next), recheckAfter)
  }

  // Edits made just before leaving the page may not have been checked yet.
  useEffect(() => {
    if (start && editCount(start.edits) > 0) {
      const n = ++asked.current
      timer.current = window.setTimeout(() => void run(n, start.file, start.edits), 0)
    }
    return () => window.clearTimeout(timer.current)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- once, for the kept draft
  }, [])

  function clear() {
    window.clearTimeout(timer.current)
    asked.current++
    clearDraft()
    setFile(null)
    setPreview(null)
    setEdits({})
    setChecking(false)
    setFailure([])
  }

  async function read(picked: File) {
    clear()
    setFile(picked)
    setBusy(true)
    try {
      const next = await api.previewTimesheet(picked)
      setPreview(next)
      setDepartment(next.department ?? '')
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  function edit(next: Edits) {
    setEdits(next)
    recheck(next)
  }

  /** Saves; the draft goes only once the save worked. */
  async function save(): Promise<TimesheetSaveResult | null> {
    if (!file || !preview) return null
    setBusy(true)
    setFailure([])
    try {
      const result = await api.saveTimesheet(file, department, edits)
      clear()
      return result
    } catch (error) {
      fail(error)
      return null
    } finally {
      setBusy(false)
    }
  }

  return {
    file,
    preview,
    edits,
    department,
    setDepartment,
    busy,
    checking,
    failure,
    setFailure,
    read,
    edit,
    save,
    remove: clear,
  }
}
