import { Toasts } from './components/Toast'
import { useToast } from './shared/useToast'
import { useStored } from './shared/useStored'
import { loadBrowserStore, type BrowserStore } from './shared/storage'
import { useMemo, useState, useRef, useEffect } from 'react'
import { Sidebar, Header } from './components/Layout'
import { SettingsPage, AddCodeDialog } from './settings/SettingsPage'
import { HelpDialog } from './components/HelpDialog'
import { HistoryControls } from './components/HistoryControls'
import { StatusScreen } from './components/StatusScreen'
import { ScheduleToolbar } from './schedule/ScheduleToolbar'
import { ScheduleTable } from './schedule/ScheduleTable'
import { SelectionBar } from './schedule/SelectionBar'
import { CodePicker } from './schedule/CodePicker'
import { groupWorkers } from './schedule/groups'
import { months, year, today, monthDays } from './schedule/calendar'
import { useHistory } from './shared/useHistory'
import { useWorkerDrag } from './team/useWorkerDrag'
import { useRange } from './schedule/useRange'
import { validateSchedule } from './schedule/rules'
import type { EditTarget } from './team/RosterEditor'
import type { Transfer } from './team/TransferPrompts'
import { TeamDialogs } from './team/TeamDialogs'
import type { Roster } from './team/team'
import { useDatabase } from './app/useDatabase'
import type { DatabaseView } from './app/fromDatabase'
import { MoveDataDialog, useMoveData } from './app/MoveDataDialog'
import { usePreviewRole } from './app/usePreviewRole'
import { usePending } from './app/usePending'
import { useSaveFlow } from './app/SaveDialog'
import { useSettingsPage } from './app/useSettingsPage'
import {
  scrollToToday,
  trimLeadingSpace,
  useUndoShortcuts,
} from './app/shortcuts'

// Schedule and code edits save to the database; team edits follow in phase 3b.
const teamEdits = false

export default function App() {
  const [store] = useState(loadBrowserStore)
  const { state, reload } = useDatabase(year)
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
  return <Workspace store={store} view={state.view} reload={reload} />
}
function Workspace({
  store,
  view,
  reload,
}: {
  store: BrowserStore
  view: DatabaseView
  reload: (quiet?: boolean) => Promise<boolean>
}) {
  const { notify, items, dismiss } = useToast()
  const [role, setRole] = usePreviewRole(notify)
  const guest = role === 'Guest'
  const manager = role === 'Manager'
  const settings = useSettingsPage(guest, () => grid.reset())
  const [collapsed, toggle] = useState(false)
  const [help, showHelp] = useState(false)
  const [managingTeam, setManagingTeam] = useState(false)
  const [directoryRevision, refreshDirectory] = useState(0)
  const { records, save } = useStored(store, notify)
  const unsaved = usePending(view)
  const scheduleChanges = unsaved.pending.cells
  const roster = view.roster
  const [moveLater, setMoveLater] = useState(false)
  const moveData = useMoveData(view, records)
  const editHistory = useHistory(role)
  const [transfer, setPendingTransfer] = useState<Transfer | null>(null)
  const drag = useWorkerDrag(manager, (worker, unit) =>
    setPendingTransfer({ worker, unit }),
  )
  const [target, setEditTarget] = useState<EditTarget | null>(null)
  function updateRoster(next: Roster, message: string, label = 'team changes') {
    if (
      !editHistory.commit<Roster>(label, roster, next, save('nomad.team'), true)
    )
      return false
    grid.reset()
    setSearchQuery('')
    setSelectedDepartments(null)
    notify('success', message)
    setEditTarget(null)
    return true
  }
  const [addingCode, setAddingCode] = useState(false)
  const [query, setSearchQuery] = useState('')
  const [departmentFilter, setSelectedDepartments] = useState<string[] | null>(
    null,
  )
  const departmentNames = roster.departments
  const selected = departmentFilter ?? departmentNames
  const frame = useRef<HTMLDivElement>(null)
  const jumpToToday = () => scrollToToday(frame.current)
  const [month, setMonth] = useState(
    today.getFullYear() === year ? today.getMonth() : 11,
  )
  useEffect(() => {
    if (!settings && month === today.getMonth()) jumpToToday()
  }, [month, settings])
  const entries = useMemo(
    () => [...view.entries, ...unsaved.pending.codes],
    [view, unsaved.pending.codes],
  )
  const lookup = useMemo(
    () => Object.fromEntries(entries.map((c) => [c.code, c])),
    [entries],
  )
  const groups = useMemo(
    () => groupWorkers(roster, selected, query, (id) => view.days.get(id)),
    [roster, selected, query, view],
  )
  const days = useMemo(() => monthDays(month), [month])
  const rows = groups.flatMap((g) => g.employees)
  const grid = useRange(
    rows,
    days[0].index,
    days.length,
    scheduleChanges,
    (next, affected, message) => {
      if (guest) return false
      try {
        const checked = validateSchedule(affected, scheduleChanges, next, year)
        const saved = editHistory.commit(
          'schedule edit',
          unsaved.pending,
          { ...unsaved.pending, cells: checked },
          unsaved.set,
        )
        if (saved && message) notify('success', message)
        return saved
      } catch (e) {
        notify('warning', (e as Error).message)
        return false
      }
    },
  )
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
  })

  function applyHistory(forward: boolean) {
    if (
      guest ||
      target ||
      transfer ||
      drag.worker ||
      grid.editing ||
      addingCode ||
      saveFlow.saving ||
      help
    )
      return
    const step = editHistory.travel(forward)
    if (!step) return
    const what = step.label.charAt(0).toUpperCase() + step.label.slice(1)
    notify(
      'success',
      what + (forward ? ' restored.' : ' undone.'),
      forward ? 'Redone' : 'Undone',
    )
    if (step.managerOnly) {
      refreshDirectory((n) => n + 1)
      setSearchQuery('')
      setSelectedDepartments(null)
      grid.reset()
    } else if (managingTeam) setManagingTeam(false)
  }
  useUndoShortcuts(guest, applyHistory)
  const controls = (
    <HistoryControls
      undo={editHistory.undo}
      redo={editHistory.redo}
      travel={applyHistory}
    />
  )
  const active = grid.range?.start
  const title =
    active && grid.count === 1
      ? rows[active.row].name + ' · ' + months[month] + ' ' + (active.col + 1)
      : grid.count + ' cells selected'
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
              change={setMonth}
              reset={grid.reset}
              jumpToToday={jumpToToday}
              manager={manager && teamEdits}
              showTeam={setManagingTeam}
              query={query}
              search={setSearchQuery}
              names={departmentNames}
              selected={selected}
              filter={setSelectedDepartments}
            />
            <SelectionBar
              guest={guest}
              controls={controls}
              unsaved={unsaved.count}
              save={saveFlow.open}
              discard={saveFlow.discard}
              employees={rows.length}
              count={grid.count}
              selecting={!!grid.range}
              edit={() => grid.edit(true)}
              clear={() => grid.assign('')}
              deselect={grid.reset}
            />
            <ScheduleTable
              frame={frame}
              month={month}
              groups={groups}
              days={days}
              manager={manager && teamEdits}
              guest={guest}
              drag={drag}
              grid={grid}
              edit={setEditTarget}
              changes={scheduleChanges}
              lookup={lookup}
              selected={selected}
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
      {saveFlow.dialog}
      {manager && teamEdits && (
        <TeamDialogs
          roster={roster}
          drag={drag}
          notify={notify}
          controls={controls}
          current={selected.length === 1 ? selected[0] : ''}
          revision={directoryRevision}
          managing={managingTeam}
          setManaging={setManagingTeam}
          transfer={transfer}
          setTransfer={setPendingTransfer}
          target={target}
          setTarget={setEditTarget}
          updateRoster={updateRoster}
          showDepartment={(name) => setSelectedDepartments([name])}
        />
      )}
      {help && (
        <HelpDialog guest={guest} manager={manager} showHelp={showHelp} />
      )}
      {!guest && grid.editing && (
        <CodePicker
          title={title}
          entries={entries}
          current={grid.code}
          count={grid.count}
          assign={grid.assign}
          close={() => grid.edit(false)}
        />
      )}
      {!guest && addingCode && (
        <AddCodeDialog
          lookup={lookup}
          add={setAddingCode}
          onSave={(item) => {
            const saved = editHistory.commit(
              'code addition',
              unsaved.pending,
              { ...unsaved.pending, codes: [...unsaved.pending.codes, item] },
              unsaved.set,
            )
            if (saved) notify('success', 'Schedule code added.')
            return saved
          }}
        />
      )}
    </div>
  )
}
