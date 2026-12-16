import { Toasts } from './components/Toast'
import { useToast } from './shared/useToast'
import { useStored } from './shared/useStored'
import { loadBrowserStore, type BrowserStore } from './shared/storage'
import { Review } from './components/Review'
import {
  ArrowRightLeft,
  Redo2,
  Undo2,
  X,
  Users,
  Eraser,
  Tags,
} from 'lucide-react'
import { useMemo, useState, useRef, useEffect } from 'react'
import { Sidebar, Header } from './components/Layout'
import { SettingsPage, AddCodeDialog } from './settings/SettingsPage'
import { HelpDialog } from './components/HelpDialog'
import { Modal } from './components/Modal'
import { Badge } from './components/Badge'
import { ScheduleToolbar } from './schedule/ScheduleToolbar'
import { ScheduleTable } from './schedule/ScheduleTable'
import { groupWorkers } from './schedule/groups'
import { months, year, today, monthDays } from './schedule/calendar'
import { useHistory } from './shared/useHistory'
import { useWorkerDrag } from './team/useWorkerDrag'
import { useRange } from './schedule/useRange'
import { validateSchedule } from './schedule/rules'
import { ManageTeam } from './team/ManageTeam'
import { editMessage, RosterDialog, type EditTarget } from './team/RosterEditor'
import {
  moveWorker,
  displayName,
  loadRoster,
  mergeRoster,
  type Roster,
  type Worker,
  type Unit,
} from './team/team'
import { codes, departments as sample, type Entry } from './data'

const sampleRoster = {
  departments: sample.map((g) => g.name),
  workers: sample.flatMap((g) =>
    g.employees.map((w) => ({
      department: g.name,
      surname: w.name.slice(0, 2),
      givenName: w.name.slice(2),
      register: w.register,
      phone: w.phone,
    })),
  ),
}

export default function App() {
  const [store] = useState(loadBrowserStore)
  if (!store)
    return (
      <p role="alert">
        We couldn’t read the saved schedule. Check browser storage and reload.
        No data was changed.
      </p>
    )
  return <Workspace store={store} />
}
function Workspace({ store }: { store: BrowserStore }) {
  const { notify, items, dismiss } = useToast()
  const [role, setRole] = useState(() => {
    try {
      return sessionStorage.getItem('nomad.previewRole') || 'Developer'
    } catch {
      return 'Developer'
    }
  })
  const guest = role === 'Guest'
  const manager = role === 'Manager'
  const [settingsPage, setSettingsPage] = useState(
    location.hash === '#settings',
  )
  const settings = !guest && settingsPage
  useEffect(() => {
    const navigate = () => {
      grid.reset()
      if (guest && location.hash === '#settings') {
        history.replaceState(null, '', '#schedule')
      }
      setSettingsPage(location.hash === '#settings')
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [guest])
  const [collapsed, toggle] = useState(false)

  const [help, showHelp] = useState(false)
  const [managingTeam, setManagingTeam] = useState(false)
  const [directoryRevision, refreshDirectory] = useState(0)
  const [confirmRefresh, setConfirmRefresh] = useState(false)
  const { records, save, refresh } = useStored(store, notify)
  const savedRoster = records['nomad.team']
  const customCodes = records['nomad.codes']
  const scheduleChanges = records['nomad.schedule.2026']
  const roster = useMemo(
    () => loadRoster(savedRoster, sampleRoster),
    [savedRoster],
  )
  const editHistory = useHistory(role)
  const [transfer, setPendingTransfer] = useState<{
    worker: Worker
    unit: Unit
  } | null>(null)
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
  function jumpToToday() {
    const container = frame.current
    const day = container?.querySelector<HTMLElement>('th.today')
    if (!container || !day) return
    const pinned = Array.from(
      container.querySelectorAll<HTMLElement>('th[rowspan="3"]'),
    )
      .filter((th) => getComputedStyle(th).position === 'sticky')
      .reduce((total, th) => total + th.offsetWidth, 0)
    container.scrollLeft =
      day.offsetLeft - (container.clientWidth + pinned - day.offsetWidth) / 2
  }
  const [month, setMonth] = useState(
    today.getFullYear() === year ? today.getMonth() : 11,
  )
  useEffect(() => {
    if (!settings && month === today.getMonth()) jumpToToday()
  }, [month, settings])
  const entries = useMemo(() => [...codes, ...customCodes], [customCodes])
  const lookup = useMemo(
    () => Object.fromEntries(entries.map((c) => [c.code, c])),
    [entries],
  )
  const groups = useMemo(
    () => groupWorkers(roster, selected, query),
    [roster, selected, query],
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
          scheduleChanges,
          checked,
          save('nomad.schedule.2026'),
        )
        if (saved && message) notify('success', message)
        return saved
      } catch (e) {
        notify('warning', (e as Error).message)
        return false
      }
    },
  )
  function refreshData(confirmed = false) {
    // Read again on confirmation in case another tab saved while the prompt was open.
    const result = refresh(!confirmed && editHistory.hasEntries)
    setConfirmRefresh(result === 'confirm')
    if (typeof result === 'string') return
    editHistory.clear()
    grid.reset()
    const names = loadRoster(result['nomad.team'], sampleRoster).departments
    setSelectedDepartments(
      (current) => current?.filter((name) => names.includes(name)) ?? null,
    )
  }

  function applyHistory(forward: boolean) {
    if (
      guest ||
      confirmRefresh ||
      target ||
      transfer ||
      drag.worker ||
      grid.editing ||
      addingCode ||
      help
    )
      return
    const step = editHistory.travel(forward)
    if (!step) return
    notify('info', forward ? 'Changes restored.' : 'Changes undone.')
    if (step.managerOnly) {
      refreshDirectory((n) => n + 1)
      setSearchQuery('')
      setSelectedDepartments(null)
      grid.reset()
    } else if (managingTeam) setManagingTeam(false)
  }
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        guest ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      applyHistory(key === 'y' || e.shiftKey)
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
  const controls = (
    <div className="history-controls">
      <button
        type="button"
        disabled={!editHistory.undo}
        title={'Undo ' + (editHistory.undo?.label ?? '') + ' (Ctrl+Z)'}
        onClick={() => applyHistory(false)}
      >
        <Undo2 />
        Undo
      </button>
      <button
        type="button"
        disabled={!editHistory.redo}
        title={'Redo ' + (editHistory.redo?.label ?? '') + ' (Ctrl+Y)'}
        onClick={() => applyHistory(true)}
      >
        <Redo2 />
        Redo
      </button>
    </div>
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
      onInput={(event) => {
        const field = event.target
        if (
          field instanceof HTMLInputElement &&
          ['text', 'search', 'tel'].includes(field.type) &&
          /^\s/.test(field.value)
        ) {
          const value = field.value.trimStart()
          const pos = Math.max(
            0,
            (field.selectionStart ?? 0) - (field.value.length - value.length),
          )
          field.value = value
          field.setSelectionRange(pos, pos)
        }
      }}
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
          refresh={() => refreshData()}
          role={role}
          settings={settings}
          showHelp={showHelp}
          setRole={(r) => {
            grid.reset()
            try {
              sessionStorage.setItem('nomad.previewRole', r)
              notify('info', 'Switched to ' + r + ' view.')
            } catch {
              notify('warning', 'Access preview will reset when you reload.')
            }
            setRole(r)
          }}
        />
        {settings ? (
          <>
            <SettingsPage entries={entries} add={setAddingCode} />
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
              manager={manager}
              showTeam={setManagingTeam}
              query={query}
              search={setSearchQuery}
              names={departmentNames}
              selected={selected}
              filter={setSelectedDepartments}
            />
            <div className="line mb-2 min-h-9 flex-wrap text-[13px]">
              <div className="actions">
                {!guest && controls}
                <span className="flex items-center gap-2 px-2 font-medium text-muted">
                  <Users className="size-4" />
                  {rows.length} {rows.length === 1 ? 'employee' : 'employees'}
                </span>
              </div>
              {guest ? (
                <span className="text-muted">Guest · View only</span>
              ) : (
                grid.range && (
                  <div className="actions">
                    <span className="mr-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-primary">
                      {grid.count} selected
                    </span>
                    <button
                      className="primary h-8"
                      onClick={() => grid.edit(true)}
                    >
                      <Tags className="size-4" /> Assign code
                    </button>
                    <button
                      className="control h-8 font-semibold text-error hover:border-red-300 hover:bg-red-50"
                      onClick={() => grid.assign('')}
                    >
                      <Eraser className="text-inherit" /> Clear
                    </button>
                    <button
                      className="size-8 rounded-lg text-muted hover:bg-slate-100"
                      aria-label="Deselect"
                      title="Deselect"
                      onClick={grid.reset}
                    >
                      <X />
                    </button>
                  </div>
                )
              )}
            </div>
            <ScheduleTable
              frame={frame}
              month={month}
              groups={groups}
              days={days}
              manager={manager}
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
      {confirmRefresh && (
        <Modal title="Refresh data?" close={() => setConfirmRefresh(false)}>
          <p>
            Another tab changed the saved data. Refreshing will clear undo and
            redo history for this tab.
          </p>
          <div className="line">
            <button
              type="button"
              className="control"
              onClick={() => setConfirmRefresh(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => refreshData(true)}
            >
              Refresh
            </button>
          </div>
        </Modal>
      )}
      {manager && drag.worker && !managingTeam && (
        <aside className="drop-list fixed right-[20px] top-[90px] z-9 max-h-[70vh] w-[min(300px,90vw)] flex-col items-stretch justify-start gap-[6px] rounded-[12px] border border-solid border-line bg-surface p-[14px] text-[13px] wrap-anywhere shadow-[0_6px_26px_#102e4930]">
          <strong>Move {displayName(drag.worker)} to</strong>
          {roster.teams.map((unit) => (
            <div key={JSON.stringify(unit)} {...drag.destination(unit)}>
              {unit.department} / {unit.name}
            </div>
          ))}
        </aside>
      )}
      {manager && transfer && (
        <Modal
          icon={ArrowRightLeft}
          title={'Move ' + displayName(transfer.worker) + '?'}
          close={() => setPendingTransfer(null)}
        >
          <Review
            changes={[
              {
                label: 'From',
                after:
                  transfer.worker.department + ' / ' + transfer.worker.team,
              },
              {
                label: 'To',
                after: transfer.unit.department + ' / ' + transfer.unit.name,
              },
            ]}
            note="Their shifts stay the same."
            action="Move worker"
            onCancel={() => setPendingTransfer(null)}
            onAccept={() => {
              if (
                updateRoster(
                  moveWorker(roster, transfer.worker.id, transfer.unit),
                  'Worker moved.',
                  'worker move',
                )
              )
                setPendingTransfer(null)
            }}
          />
        </Modal>
      )}
      {manager && managingTeam && (
        <Modal title="Manage team" close={() => setManagingTeam(false)}>
          <ManageTeam
            key={directoryRevision}
            notify={notify}
            controls={controls}
            drag={drag}
            roster={roster}
            edit={setEditTarget}
            current={selected.length === 1 ? selected[0] : ''}
            apply={(batch, message) => {
              if (updateRoster(mergeRoster(roster, batch), message)) {
                if (batch.workers.length === 1)
                  setSelectedDepartments([batch.workers[0].department])
                if (batch.workers.length) setManagingTeam(false)
                return true
              }
              return false
            }}
          />
        </Modal>
      )}
      {manager && target && (
        <RosterDialog
          roster={roster}
          target={target}
          apply={(next) => updateRoster(next, editMessage(target))}
          close={() => setEditTarget(null)}
        />
      )}
      {help && (
        <HelpDialog guest={guest} manager={manager} showHelp={showHelp} />
      )}
      {!guest && grid.editing && (
        <Modal title={title} close={() => grid.edit(false)}>
          <div className="choices mb-[16px] max-h-[52vh] overflow-auto">
            {entries.map((item) => (
              <button
                className="w-full justify-start rounded-[5px] p-[7px] text-left text-[13px] hover:bg-[#edf1f4] aria-pressed:bg-[#dff5ed]"
                key={item.code}
                aria-pressed={item.code === grid.code}
                onClick={() => grid.assign(item.code)}
              >
                <Badge item={item} />
                {item.en}
              </button>
            ))}
          </div>
          <button className="control" onClick={() => grid.assign('')}>
            Clear {grid.count === 1 ? 'cell' : 'cells'}
          </button>
        </Modal>
      )}
      {!guest && addingCode && (
        <AddCodeDialog
          lookup={lookup}
          add={setAddingCode}
          onSave={(item) => {
            const saved = editHistory.commit<Entry[]>(
              'code addition',
              customCodes,
              [...customCodes, item],
              save('nomad.codes'),
            )
            if (saved) notify('success', 'Schedule code added.')
            return saved
          }}
        />
      )}
    </div>
  )
}
