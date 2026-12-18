import { useMemo, useState } from 'react'
import { useToast } from '../shared/useToast'
import { useHistory } from '../shared/useHistory'
import { groupWorkers } from '../schedule/groups'
import { today, monthDays, daysIn } from '../schedule/calendar'
import { useRange } from '../schedule/useRange'
import { validateSchedule } from '../schedule/rules'
import type { Changes, Employee } from '../schedule/range'
import type { DatabaseView } from './fromDatabase'
import { usePreviewRole } from './usePreviewRole'
import { usePending } from './usePending'
import { useSaveFlow } from './SaveDialog'
import { useTeamEdits } from './useTeamEdits'
import { useCodeEdits } from './useCodeEdits'
import { useRoute } from './useRoute'
import { useYearSwitch } from './useYearSwitch'
import { useEditControls } from './useEditControls'
import { touchedPeople } from './rosterChanges'

export type WorkspaceProps = {
  view: DatabaseView
  reload: (quiet?: boolean) => Promise<boolean>
  /** The year on screen; switching is true while another one loads. */
  year: number
  switching: boolean
  setYear: (year: number) => void
}

/**
 * Everything the pages share: the loaded data, role, page, unsaved edits
 * with undo, the month and filters on screen, the cell selection, and the
 * save, year and team flows. The pages read it through useWorkspace().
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
  const guest = role === 'Guest'
  const manager = role === 'Manager'
  const route = useRoute({ guest, manager }, () => grid.reset())
  const [help, showHelp] = useState(false)
  const [addingCode, setAddingCode] = useState(false)
  const unsaved = usePending(view)
  const roster = unsaved.roster
  const history = useHistory(role)
  const [query, search] = useState('')
  const [departmentFilter, filter] = useState<string[] | null>(null)
  const selected = departmentFilter ?? roster.departments
  const [month, setMonth] = useState(today.getMonth())
  function resetView() {
    search('')
    filter(null)
    grid.reset()
  }
  const team = useTeamEdits({
    manager,
    unsaved,
    history,
    notify,
    changed: resetView,
  })
  const codes = useCodeEdits({ view, unsaved, history, notify })
  const entries = codes.entries
  const lookup = useMemo(
    () => Object.fromEntries(entries.map((c) => [c.code, c])),
    [entries],
  )
  const groups = useMemo(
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
  const touched = useMemo(() => touchedPeople(unsaved.team), [unsaved.team])
  const days = useMemo(() => monthDays(year, month), [year, month])
  const rows = groups.flatMap((g) => g.employees)
  const cells = unsaved.pending.cells

  // Every schedule edit passes the rules here.
  function saveCells(next: Changes, affected: Employee[], message?: string) {
    if (guest || switching) return false
    try {
      const checked = validateSchedule(affected, cells, next, year)
      const saved = history.commit(
        'schedule edit',
        unsaved.pending,
        { ...unsaved.pending, cells: checked },
        unsaved.set,
      )
      if (saved && message)
        notify('success', message + ' Save to keep them.', 'Not saved yet')
      return saved
    } catch (e) {
      notify('warning', (e as Error).message)
      return false
    }
  }
  const grid = useRange(rows, days[0].index, days.length, cells, saveCells)
  const saveFlow = useSaveFlow({
    unsaved,
    roster,
    history,
    notify,
    reset: () => {
      grid.reset()
      filter(null)
    },
    reload,
    year,
  })
  const years = useYearSwitch({
    year,
    setYear,
    month,
    setMonth,
    unsaved,
    history,
    reset: grid.reset,
    save: (then) => saveFlow.open(then),
  })
  const { saveButtons, controls } = useEditControls({
    guest,
    busy: grid.editing || addingCode || help || !!years.dialog,
    history,
    notify,
    unsaved,
    saveFlow,
    team,
    resetView,
  })

  return {
    view,
    year,
    month,
    toast,
    notify,
    role,
    setRole: (next: string) => {
      grid.reset()
      setRole(next)
    },
    guest,
    manager,
    route,
    help,
    showHelp,
    addingCode,
    setAddingCode,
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
    rows,
    days,
    touched,
    grid,
    team,
    saveFlow,
    years,
    saveButtons,
    controls,
  }
}

export type Workspace = ReturnType<typeof useWorkspaceState>
