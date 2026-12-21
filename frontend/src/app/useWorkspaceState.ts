import { useMemo, useState } from 'react'
import { scheduleMode, type ScheduleMode } from '../schedule/mode'
import { useToast } from '../shared/useToast'
import { useUndo } from '../shared/useUndo'
import { filterGroups, groupWorkers } from '../schedule/groups'
import {
  scheduleFilters,
  useScheduleFilters,
} from '../schedule/useScheduleFilters'
import { today, monthDays, daysIn } from '../schedule/calendar'
import { useRange } from '../schedule/useRange'
import { validateSchedule } from '../schedule/rules'
import type { Changes, Employee } from '../schedule/range'
import type { DatabaseView } from './fromDatabase'
import { usePreviewRole } from './usePreviewRole'
import { usePending } from './usePending'
import { useSave } from './useSave'
import { useTeamEdits } from './useTeamEdits'
import { useCodeEdits } from './useCodeEdits'
import { useRoute } from './useRoute'
import { useYearSwitch } from './useYearSwitch'
import { useEditControls } from './useEditControls'
import { touchedPeople } from './rosterChanges'
import { useSaveShortcut } from './shortcuts'

/** The Import page hands the header its Save: ready once the preview can be saved. */
export type ImportSave = { ready: boolean; saving: boolean; save: () => void }

export type WorkspaceProps = {
  view: DatabaseView
  reload: (quiet?: boolean) => Promise<DatabaseView | null>
  /** The year on screen; switching is true while another one loads. */
  year: number
  switching: boolean
  setYear: (year: number) => void
}

/**
 * Everything the pages share: the loaded data, role, page, unsaved edits with
 * undo and the Save to database flow, the month and filters on screen, the cell
 * selection, and the year and team flows. The pages read it through useWorkspace().
 */
export function useWorkspaceState({
  view,
  reload,
  year,
  switching,
  setYear,
}: WorkspaceProps) {
  const toast = useToast()
  const { notify } = toast
  const [role, setRole] = usePreviewRole(notify)
  const [requested, setMode] = useState<ScheduleMode>('edit')
  const columns = useScheduleFilters()
  const [help, showHelp] = useState(false)
  const [addingCode, setAddingCode] = useState(false)
  // An edit or delete dialog on Settings is open: undo waits.
  const [codeDialog, setCodeDialog] = useState(false)
  const undoStack = useUndo(role)
  const unsaved = usePending(view, undoStack)
  const roster = unsaved.roster
  const [query, search] = useState('')
  const [departmentFilter, filter] = useState<string[] | null>(null)
  const selected = departmentFilter ?? roster.departments
  const filtered =
    !!query.trim() ||
    departmentFilter !== null ||
    Object.keys(columns.filters).length > 0
  const schedule = scheduleMode(role, filtered, requested)
  if (requested !== (schedule.mode ?? 'edit')) setMode(schedule.mode ?? 'edit')
  const guest = role === 'Guest' || schedule.mode === 'view'
  const manager = role === 'Manager' && !guest
  const [month, setMonth] = useState(today.getMonth())
  function resetView() {
    search('')
    filter(null)
    grid.reset()
  }
  const team = useTeamEdits({
    manager,
    unsaved,
    notify,
    changed: resetView,
  })
  const codes = useCodeEdits({ view, unsaved, notify })
  const entries = codes.entries
  const lookup = useMemo(
    () => Object.fromEntries(entries.map((c) => [c.code, c])),
    [entries],
  )
  // Everyone the search and departments show, then the column filters.
  const pool = useMemo(
    () =>
      groupWorkers(
        roster,
        selected,
        query,
        (id) => view.days.get(id),
        daysIn(year),
      ),
    [roster, selected, query, view, year],
  )
  const groups = useMemo(
    () => filterGroups(pool, columns.filters),
    [pool, columns.filters],
  )
  const touched = useMemo(() => touchedPeople(unsaved.team), [unsaved.team])
  const days = useMemo(() => monthDays(year, month), [year, month])
  const rows = groups.flatMap((g) => g.employees)
  const cells = unsaved.pending.cells

  // Every schedule edit passes the rules here, then waits for Save to database.
  function saveCells(next: Changes, affected: Employee[]) {
    if (guest || switching || saver.saving) return false
    try {
      const checked = validateSchedule(affected, cells, next, year)
      return unsaved.commit('schedule edit', {
        ...unsaved.pending,
        cells: checked,
      })
    } catch (e) {
      notify('warning', (e as Error).message)
      return false
    }
  }
  const grid = useRange(rows, days[0].index, days.length, cells, saveCells)
  const columnFilters = scheduleFilters(
    columns,
    pool.flatMap((g) => g.employees),
    grid.reset,
  )
  const route = useRoute({ guest, manager }, () => {
    grid.reset()
    setMode('edit')
  })
  const saver = useSave({ unsaved, roster, notify, reload, year, undoStack })
  // The one Save to database (header, Ctrl+S): unsaved edits first; on the
  // Import page, once there are none, the timesheet in the preview.
  const [importSave, setImportSave] = useState<ImportSave | null>(null)
  const importReady = route === 'import' && !!importSave?.ready
  const headerSave = {
    count: unsaved.count,
    ready: unsaved.count > 0 || importReady,
    saving: saver.saving || (route === 'import' && !!importSave?.saving),
    importing: unsaved.count === 0 && importReady,
    save: () =>
      unsaved.count > 0 ? void saver.save() : importReady && importSave?.save(),
  }
  useSaveShortcut(
    guest || !headerSave.ready || headerSave.saving,
    headerSave.save,
  )
  const years = useYearSwitch({
    year,
    setYear,
    month,
    setMonth,
    unsaved,
    undoStack,
    save: saver.save,
    reset: grid.reset,
  })
  const edits = useEditControls({
    guest,
    busy:
      grid.editing ||
      addingCode ||
      codeDialog ||
      help ||
      !!years.asking ||
      saver.saving,
    undoStack,
    notify,
    team,
    resetView,
  })

  return {
    view,
    /** Loads everything again from the database, as after a timesheet import. */
    reload,
    year,
    month,
    toast,
    notify,
    role,
    schedule,
    cycleMode: () => {
      grid.reset()
      setMode(schedule.next)
    },
    setRole: (next: string) => {
      grid.reset()
      setMode('edit')
      setRole(next)
    },
    guest,
    manager,
    route,
    help,
    showHelp,
    addingCode,
    setAddingCode,
    setCodeDialog,
    unsaved,
    roster,
    cells,
    codes,
    entries,
    lookup,
    query,
    search,
    selected,
    filter,
    groups,
    /** Schedule column filters (Department, Team, Job title, name, Worker ID). */
    columnFilters,
    rows,
    days,
    touched,
    grid,
    team,
    saver,
    headerSave,
    setImportSave,
    years,
    controls: edits.controls,
  }
}

export type Workspace = ReturnType<typeof useWorkspaceState>
