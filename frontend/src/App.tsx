import { useStored } from './shared/useStored'
import { loadBrowserStore, type openStore } from './shared/storage'
import { Review } from './components/Review'
import {
  ArrowRightLeft,
  Trash2,
  UserRoundPen,
  PencilLine,
  Redo2,
  Undo2,
  X,
  Check,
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
import { RosterEditor, type EditTarget } from './team/RosterEditor'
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
function Workspace({ store }: { store: ReturnType<typeof openStore> }) {
  const [role, setRole] = useState(() => {
    try {
      return sessionStorage.getItem('nomad.previewRole') || 'Developer'
    } catch {
      return 'Developer'
    }
  })
  const guest = role === 'Guest'
  const manager = role === 'Manager'
  const [settingsPage, setSettings] = useState(location.hash === '#settings')
  const settings = !guest && settingsPage
  useEffect(() => {
    const navigate = () => {
      grid.reset()
      if (guest && location.hash === '#settings') {
        history.replaceState(null, '', '#schedule')
      }
      setSettings(location.hash === '#settings')
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [guest])
  const [collapsed, toggle] = useState(false)

  const [help, showHelp] = useState(false)
  const [manage, showTeam] = useState(false)
  const [directoryRevision, refreshDirectory] = useState(0)
  const [validationError, setValidationError] = useState('')

  const [saved, storeTeam] = useStored(store, 'nomad.team')
  const roster = useMemo(() => loadRoster(saved, sampleRoster), [saved])
  const editHistory = useHistory(role)
  const [transfer, askMove] = useState<{ worker: Worker; unit: Unit } | null>(
    null,
  )
  const drag = useWorkerDrag(manager, (worker, unit) =>
    askMove({ worker, unit }),
  )
  const [target, edit] = useState<EditTarget | null>(null)
  function updateRoster(next: Roster, label = 'team changes') {
    if (!editHistory.commit<Roster>(label, roster, next, storeTeam, true))
      return false
    grid.reset()
    setSearchQuery('')
    setSelectedDepartments(null)
    edit(null)
    return true
  }
  const [adding, add] = useState(false)
  const [extra, saveCodes] = useStored(store, 'nomad.codes')
  const [changes, save] = useStored(store, 'nomad.schedule.2026')
  const [query, setSearchQuery] = useState('')
  const [selection, setSelectedDepartments] = useState<string[] | null>(null)
  const names = roster.departments
  const selected = selection ?? names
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
  const entries = useMemo(() => [...codes, ...extra], [extra])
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
    changes,
    (next, affected) => {
      if (guest) return false
      try {
        const checked = validateSchedule(affected, changes, next, year)
        setValidationError('')
        return editHistory.commit('schedule edit', changes, checked, save)
      } catch (e) {
        setValidationError((e as Error).message)
        return false
      }
    },
  )
  function applyHistory(forward: boolean) {
    if (
      guest ||
      target ||
      transfer ||
      drag.worker ||
      grid.editing ||
      adding ||
      help ||
      validationError
    )
      return
    const step = editHistory.travel(forward)
    if (!step) return
    if (step.managerOnly) {
      refreshDirectory((n) => n + 1)
      setSearchQuery('')
      setSelectedDepartments(null)
      grid.reset()
    } else if (manage) showTeam(false)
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
      className={collapsed ? 'app compact' : 'app'}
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
      <Sidebar
        collapsed={collapsed}
        toggle={toggle}
        guest={guest}
        settings={settings}
      />
      <main>
        <Header
          role={role}
          settings={settings}
          showHelp={showHelp}
          setRole={(r) => {
            grid.reset()
            setValidationError('')
            setRole(r)
          }}
        />
        {settings ? (
          <SettingsPage entries={entries} add={add} />
        ) : (
          <>
            <ScheduleToolbar
              month={month}
              change={setMonth}
              reset={grid.reset}
              jumpToToday={jumpToToday}
              manager={manager}
              showTeam={showTeam}
              query={query}
              search={setSearchQuery}
              names={names}
              selected={selected}
              filter={setSelectedDepartments}
            />
            <ScheduleTable
              frame={frame}
              month={month}
              groups={groups}
              days={days}
              manager={manager}
              guest={guest}
              drag={drag}
              grid={grid}
              edit={edit}
              changes={changes}
              lookup={lookup}
              selected={selected}
            />
          </>
        )}
        <footer className="line">
          {!settings && grid.range ? (
            <div className="actions">
              <span>{grid.count} selected</span>
              <button onClick={() => grid.edit(true)}>Assign code</button>
              <button onClick={() => grid.assign('')}>Clear</button>
              <button aria-label="Deselect" onClick={grid.reset}>
                <X />
              </button>
            </div>
          ) : (
            <span>
              {settings
                ? entries.length + ' codes'
                : rows.length +
                  (rows.length === 1 ? ' employee' : ' employees')}
            </span>
          )}
          {guest ? (
            <span>Guest · View only</span>
          ) : (
            !settings && (
              <span className="hint">
                {grid.range
                  ? 'Drag to move · Ctrl + drag to copy'
                  : 'Drag or Shift-click to select cells'}
              </span>
            )
          )}
          <span>
            {!guest && controls}
            <Check />
            Saved in this browser
          </span>
        </footer>
      </main>
      {manager && drag.worker && !manage && (
        <aside className="drop-list">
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
          close={() => askMove(null)}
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
            onCancel={() => askMove(null)}
            onAccept={() => {
              if (
                updateRoster(
                  moveWorker(roster, transfer.worker.id, transfer.unit),
                  'worker move',
                )
              )
                askMove(null)
            }}
          />
        </Modal>
      )}
      {validationError && (
        <Modal
          title="Can’t save this shift"
          close={() => setValidationError('')}
        >
          <p role="alert">{validationError}</p>
          <button className="primary" onClick={() => setValidationError('')}>
            OK
          </button>
        </Modal>
      )}
      {manager && manage && (
        <Modal title="Manage team" close={() => showTeam(false)}>
          <ManageTeam
            key={directoryRevision}
            controls={controls}
            drag={drag}
            roster={roster}
            edit={edit}
            current={selected.length === 1 ? selected[0] : ''}
            apply={(batch) => {
              if (updateRoster(mergeRoster(roster, batch))) {
                if (batch.workers.length === 1)
                  setSelectedDepartments([batch.workers[0].department])
                if (batch.workers.length) showTeam(false)
                return true
              }
              return false
            }}
          />
        </Modal>
      )}
      {manager && target && (
        <Modal
          icon={
            target.kind === 'delete'
              ? Trash2
              : target.kind === 'worker'
                ? UserRoundPen
                : PencilLine
          }
          title={
            target.kind === 'delete'
              ? target.team
                ? 'Delete team?'
                : 'Delete department?'
              : target.kind === 'worker'
                ? 'Edit ' + displayName(target.worker)
                : 'Rename ' + target.kind
          }
          close={() => edit(null)}
        >
          <RosterEditor
            roster={roster}
            target={target}
            apply={updateRoster}
            close={() => edit(null)}
          />
        </Modal>
      )}
      {help && (
        <HelpDialog guest={guest} manager={manager} showHelp={showHelp} />
      )}
      {!guest && grid.editing && (
        <Modal title={title} close={() => grid.edit(false)}>
          <div className="choices">
            {entries.map((item) => (
              <button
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
      {!guest && adding && (
        <AddCodeDialog
          lookup={lookup}
          add={add}
          onSave={(item) =>
            editHistory.commit<Entry[]>(
              'code addition',
              extra,
              [...extra, item],
              saveCodes,
            )
          }
        />
      )}
    </div>
  )
}
