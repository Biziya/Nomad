import { Toasts } from './components/Toast'
import { useToast } from './shared/useToast'
import { useStored } from './shared/useStored'
import { loadBrowserStore, type BrowserStore } from './shared/storage'
import { useMemo, useState, useRef, useEffect } from 'react'
import { Sidebar, Header } from './components/Layout'
import { SettingsPage, AddCodeDialog } from './settings/SettingsPage'
import { HelpDialog } from './components/HelpDialog'
import { StatusScreen } from './components/StatusScreen'
import { ScheduleToolbar } from './schedule/ScheduleToolbar'
import { ScheduleTable } from './schedule/ScheduleTable'
import { SelectionBar } from './schedule/SelectionBar'
import { CodePicker, pickerTitle } from './schedule/CodePicker'
import { groupWorkers } from './schedule/groups'
import { months, today, thisYear, monthDays, daysIn } from './schedule/calendar'
import { useHistory } from './shared/useHistory'
import { useRange } from './schedule/useRange'
import { validateSchedule } from './schedule/rules'
import { useDatabase } from './app/useDatabase'
import type { DatabaseView } from './app/fromDatabase'
import { MoveDataDialog, useMoveData } from './app/MoveDataDialog'
import { usePreviewRole } from './app/usePreviewRole'
import { usePending } from './app/usePending'
import { useSaveFlow } from './app/SaveDialog'
import { useTeamEdits } from './app/useTeamEdits'
import { useCodeEdits } from './app/useCodeEdits'
import { useSettingsPage } from './app/useSettingsPage'
import { useYearSwitch } from './app/useYearSwitch'
import { useEditControls } from './app/useEditControls'
import { useRotation } from './app/useRotation'
import { touchedPeople } from './app/rosterChanges'
import type { Changes, Employee } from './schedule/range'
import { scrollToToday, trimLeadingSpace } from './app/shortcuts'

export default function App() {
  const [store] = useState(loadBrowserStore)
  const [wanted, setYear] = useState(thisYear)
  const { state, reload } = useDatabase(wanted)
  if (!store)
    return (
      <p role="alert">
        We couldn’t read the saved schedule. Check browser storage and reload.
        No data was changed.
      </p>
    )
  if (state.status !== 'ready')
    return (
      <StatusScreen
        error={state.status === 'error' ? state.message : undefined}
        retry={() => reload()}
      />
    )
  return (
    <Workspace
      store={store}
      view={state.view}
      year={state.year}
      switching={wanted !== state.year}
      setYear={setYear}
      reload={reload}
    />
  )
}
function Workspace({
  store,
  view,
  year,
  switching,
  setYear,
  reload,
}: {
  store: BrowserStore
  view: DatabaseView
  reload: (quiet?: boolean) => Promise<boolean>
  /** The year on screen; switching is true while another one loads. */
  year: number
  switching: boolean
  setYear: (year: number) => void
}) {
  const { notify, items, dismiss } = useToast()
  const [role, setRole] = usePreviewRole(notify)
  const guest = role === 'Guest'
  const manager = role === 'Manager'
  const settings = useSettingsPage(guest, () => grid.reset())
  const [collapsed, toggle] = useState(false)
  const [help, showHelp] = useState(false)
  const { records } = useStored(store, notify)
  const unsaved = usePending(view)
  const scheduleChanges = unsaved.pending.cells
  const roster = unsaved.roster
  const [moveLater, setMoveLater] = useState(false)
  const moveData = useMoveData(view, records)
  const editHistory = useHistory(role)
  const team = useTeamEdits({
    manager,
    unsaved,
    history: editHistory,
    notify,
    year,
    changed: () => {
      grid.reset()
      setSearchQuery('')
      setSelectedDepartments(null)
    },
  })
  const [addingCode, setAddingCode] = useState(false)
  const [query, setSearchQuery] = useState('')
  const [departmentFilter, setSelectedDepartments] = useState<string[] | null>(
    null,
  )
  const departmentNames = roster.departments
  const selected = departmentFilter ?? departmentNames
  const frame = useRef<HTMLDivElement>(null)
  const jumpToToday = () => scrollToToday(frame.current)
  const [month, setMonth] = useState(today.getMonth())
  useEffect(() => {
    if (!settings && year === thisYear && month === today.getMonth())
      jumpToToday()
  }, [year, month, settings])
  const codes = useCodeEdits({ view, unsaved, history: editHistory, notify })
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
  // Every schedule edit (cells, a fill or a rotation) passes the rules here;
  // a trip restart also changes the team (a new cycle start) in the same step.
  function saveCells(
    next: Changes,
    affected: Employee[],
    message?: string,
    team?: typeof roster,
  ) {
    if (guest || switching) return false
    try {
      const checked = validateSchedule(affected, scheduleChanges, next, year)
      const saved = editHistory.commit(
        team ? 'trip restart' : 'schedule edit',
        unsaved.pending,
        { ...unsaved.pending, cells: checked, ...(team && { roster: team }) },
        unsaved.set,
        !!team,
      )
      if (saved && message)
        notify('success', message + ' Save to keep them.', 'Not saved yet')
      return saved
    } catch (e) {
      notify('warning', (e as Error).message)
      return false
    }
  }
  const grid = useRange(
    rows,
    days[0].index,
    days.length,
    scheduleChanges,
    saveCells,
  )
  const rotation = useRotation({
    roster,
    daysOf: (id) => view.days.get(id),
    year,
    cells: scheduleChanges,
    entries,
    lookup,
    rows,
    monthStart: days[0].index,
    range: grid.range,
    apply: saveCells,
  })
  const saveFlow = useSaveFlow({
    unsaved,
    roster,
    history: editHistory,
    notify,
    reset: () => {
      grid.reset()
      setSelectedDepartments(null)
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
    history: editHistory,
    reset: grid.reset,
    save: (then) => saveFlow.open(then),
  })

  const { saveButtons, controls } = useEditControls({
    guest,
    busy:
      grid.editing ||
      addingCode ||
      help ||
      !!years.dialog ||
      !!rotation.dialog ||
      (!!moveData && !moveLater),
    history: editHistory,
    notify,
    unsaved,
    saveFlow,
    team,
    resetView: () => {
      setSearchQuery('')
      setSelectedDepartments(null)
      grid.reset()
    },
  })
  return (
    <div
      className={
        'grid h-dvh max-[691px]:flex max-[691px]:flex-col ' +
        (collapsed
          ? 'compact grid-cols-[66px_minmax(0,1fr)]'
          : 'grid-cols-[192px_minmax(0,1fr)]')
      }
      onInput={trimLeadingSpace}
    >
      <Toasts items={items} dismiss={dismiss} />
      <Sidebar
        collapsed={collapsed}
        toggle={toggle}
        guest={guest}
        settings={settings}
      />
      <main className="flex min-h-0 flex-col px-[26px] pb-3 max-[981px]:px-[14px] max-[691px]:flex-1">
        <Header
          refresh={saveFlow.refresh}
          save={!guest && saveButtons}
          role={role}
          settings={settings}
          showHelp={showHelp}
          setRole={(r) => {
            grid.reset()
            setRole(r)
          }}
        />
        {settings ? (
          <>
            <SettingsPage
              entries={entries}
              add={guest ? undefined : setAddingCode}
              remove={guest ? undefined : codes.remove}
            />
            <div className="line min-h-[44px] text-[12px] text-muted">
              {entries.length} codes
              {controls}
            </div>
          </>
        ) : (
          <>
            <ScheduleToolbar
              month={month}
              year={year}
              go={years.go}
              reset={grid.reset}
              jumpToToday={jumpToToday}
              manager={manager}
              showTeam={team.setManaging}
              query={query}
              search={setSearchQuery}
              names={departmentNames}
              selected={selected}
              filter={setSelectedDepartments}
            />
            <SelectionBar
              guest={guest}
              controls={controls}
              employees={rows.length}
              count={grid.count}
              selecting={!!grid.range}
              edit={() => grid.edit(true)}
              clear={() => grid.assign('')}
              deselect={grid.reset}
              fills={manager ? rotation : undefined}
            />
            <ScheduleTable
              frame={frame}
              month={month}
              groups={groups}
              days={days}
              manager={manager}
              guest={guest}
              drag={team.drag}
              grid={grid}
              edit={team.setTarget}
              changes={scheduleChanges}
              lookup={lookup}
              selected={selected}
              touched={touched}
            />
          </>
        )}
      </main>
      {moveData && !guest && !moveLater && (
        <MoveDataDialog
          data={moveData}
          notify={notify}
          later={() => setMoveLater(true)}
          moved={() => reload(true)}
        />
      )}
      {years.dialog}
      {rotation.dialog}
      {saveFlow.dialog}
      {team.dialogs(
        controls,
        saveButtons,
        selected.length === 1 ? selected[0] : '',
        (name) => setSelectedDepartments([name]),
        { lookup, month },
      )}
      {help && (
        <HelpDialog guest={guest} manager={manager} showHelp={showHelp} />
      )}
      {!guest && grid.editing && (
        <CodePicker
          title={pickerTitle(grid.range, grid.count, rows, months[month])}
          entries={entries}
          current={grid.code}
          count={grid.count}
          assign={grid.assign}
          close={() => grid.edit(false)}
        />
      )}
      {!guest && addingCode && (
        <AddCodeDialog lookup={lookup} add={setAddingCode} onSave={codes.add} />
      )}
    </div>
  )
}
