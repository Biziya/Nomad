import { useStored } from './useStored'
import { loadBrowserStore, type openStore } from './storage'
import { Review } from './Review'
import {
  ArrowRightLeft,
  Trash2,
  UserRoundPen,
  PencilLine,
  type LucideIcon,
} from 'lucide-react'
import { useHistory } from './useHistory'
import { useWorkerDrag } from './useWorkerDrag'
import { moveWorker, type Worker, type Unit } from './team'
import { Redo2 } from 'lucide-react'
import { DepartmentFilter } from './DepartmentFilter'
import { ManageTeam } from './ManageTeam'
import { displayName, loadRoster, mergeRoster, type Roster } from './team'
import { RosterEditor, type EditTarget } from './RosterEditor'
import { Pencil } from 'lucide-react'
import { validateSchedule } from './rules'
import { CircleHelp, Users } from 'lucide-react'
import { useRange } from './useRange'
import { useMemo, useState, useRef, useEffect, type ReactNode } from 'react'
import {
  CalendarDays,
  Settings,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  X,
  Check,
  ChevronsLeft,
  ChevronsRight,
  Undo2,
} from 'lucide-react'
import { codes, departments as sample, type Entry } from './data'

const originalDays = new Map(
  sample.flatMap((g) => g.employees.map((w) => [w.register, w.days] as const)),
)
const blankDays = Array<string>(365).fill('')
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

const months =
  'January February March April May June July August September October November December'.split(
    ' ',
  )
const today = new Date()
const year = 2026
const palette = [
  '#bcf0cf',
  '#ffe0a1',
  '#fff2a5',
  '#c9dcfa',
  '#bcb7f5',
  '#ffa9af',
  '#adf1ef',
  '#ebd8f5',
]

function Modal({
  icon: Icon,
  title,
  close,
  children,
}: {
  icon?: LucideIcon
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section>
        <div className="line">
          <h2>
            {Icon && (
              <span
                className={
                  Icon === Trash2 ? 'review-icon remove' : 'review-icon'
                }
              >
                <Icon />
              </span>
            )}
            {title}
          </h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}

function codeStyle(color?: string) {
  if (!color) return {}
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return {
    backgroundColor: color,
    color: 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? 'white' : '#102030',
  }
}
function Badge({ item }: { item: Entry }) {
  return (
    <b className="badge" style={codeStyle(item.color)}>
      {item.code}
    </b>
  )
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
  const [problem, error] = useState('')
  const [hex, setHex] = useState(palette[0])
  const [saved, storeTeam] = useStored(store, 'nomad.team')
  const roster = useMemo(() => loadRoster(saved, sampleRoster), [saved])
  const log = useHistory(role)
  const [transfer, askMove] = useState<{ worker: Worker; unit: Unit } | null>(
    null,
  )
  const drag = useWorkerDrag(manager, (worker, unit) =>
    askMove({ worker, unit }),
  )
  const [target, edit] = useState<EditTarget | null>(null)
  function updateRoster(next: Roster, label = 'team changes') {
    if (!log.commit<Roster>(label, roster, next, storeTeam, true)) return false
    grid.reset()
    search('')
    filter(null)
    edit(null)
    return true
  }
  const [adding, add] = useState(false)
  const [extra, saveCodes] = useStored(store, 'nomad.codes')
  const [changes, save] = useStored(store, 'nomad.schedule.2026')
  const [query, search] = useState('')
  const [selection, filter] = useState<string[] | null>(null)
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
  const [month, change] = useState(
    today.getFullYear() === year ? today.getMonth() : 11,
  )
  useEffect(() => {
    if (!settings && month === today.getMonth()) jumpToToday()
  }, [month, settings])
  const entries = [...codes, ...extra]
  const lookup = Object.fromEntries(entries.map((c) => [c.code, c]))
  const groups = names
    .map((name, index) => {
      const employees = roster.teams
        .filter((t) => t.department === name)
        .flatMap((unit) =>
          roster.workers
            .filter((w) => w.department === name && w.team === unit.name)
            .map((worker) => ({
              ...worker,
              unit,
              name: displayName(worker),
              days: originalDays.get(worker.id) ?? blankDays,
            }))
            .filter((e) =>
              [e.name, e.register, e.phone, e.team]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
            ),
        )
      return { name, index, employees }
    })
    .filter((g) => selected.includes(g.name) && g.employees.length)
  const days = Array.from(
    { length: new Date(year, month + 1, 0).getDate() },
    (_, i) => {
      const day = i + 1
      const weekday = new Date(year, month, day).getDay()
      const current =
        year === today.getFullYear() &&
        month === today.getMonth() &&
        day === today.getDate()
      return {
        day,
        index: (Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / 86400000,
        label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][weekday],
        css: current
          ? 'today'
          : weekday === 0 || weekday === 6
            ? 'weekend'
            : '',
      }
    },
  )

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
        error('')
        return log.commit('schedule edit', changes, checked, save)
      } catch (e) {
        error((e as Error).message)
        return false
      }
    },
  )
  function travel(forward: boolean) {
    if (
      guest ||
      target ||
      transfer ||
      drag.worker ||
      grid.editing ||
      adding ||
      help ||
      problem
    )
      return
    const step = log.travel(forward)
    if (!step) return
    if (step.managerOnly) {
      refreshDirectory((n) => n + 1)
      search('')
      filter(null)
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
      travel(key === 'y' || e.shiftKey)
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
  const controls = (
    <div className="history-controls">
      <button
        type="button"
        disabled={!log.undo}
        title={'Undo ' + (log.undo?.label ?? '') + ' (Ctrl+Z)'}
        onClick={() => travel(false)}
      >
        <Undo2 />
        Undo
      </button>
      <button
        type="button"
        disabled={!log.redo}
        title={'Redo ' + (log.redo?.label ?? '') + ' (Ctrl+Y)'}
        onClick={() => travel(true)}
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
      <aside>
        <button
          className="brand"
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => toggle(!collapsed)}
        >
          <svg viewBox="0 0 36 34" aria-hidden="true">
            <path
              fill="#00886c"
              d="M0 29 14 4h7L7 29zm11 0L23 8l13 21h-8l-5-9-5 9z"
            />
          </svg>
          <span>Nomad</span>
          {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
        </button>
        <nav>
          <a
            href="#schedule"
            aria-label="Schedule"
            className={!settings ? 'active' : ''}
          >
            <CalendarDays />
            <span>Schedule</span>
          </a>
          {!guest && (
            <a
              href="#settings"
              aria-label="Settings"
              className={settings ? 'active' : ''}
            >
              <Settings />
              <span>Settings</span>
            </a>
          )}
        </nav>
        <small className="version">v0.0.0.1</small>
      </aside>
      <main>
        <header className="line">
          <h1>{settings ? 'Settings' : 'Employee schedule'}</h1>
          <div className="actions">
            <button
              aria-label="Help"
              className="help"
              onClick={() => showHelp(true)}
            >
              <CircleHelp />
            </button>
            <button
              aria-label="User information"
              className="profile"
              popoverTarget="account"
            >
              BK
            </button>
          </div>
          <div popover="auto" id="account">
            <strong>User information</strong>
            <dl>
              <dt>Domain</dt>
              <dd>{location.hostname}</dd>
              <dt>Username</dt>
              <dd>Bek</dd>
              <dt>Last verified</dt>
              <dd>Not verified</dd>
            </dl>
            <label>
              Access level
              <select
                value={role}
                onChange={(e) => {
                  grid.reset()
                  error('')
                  try {
                    sessionStorage.setItem('nomad.previewRole', e.target.value)
                  } catch {
                    alert('Access preview will reset when you reload.')
                  }
                  setRole(e.target.value)
                }}
              >
                {['Developer', 'Manager', 'Guest'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <small>Preview · Saved in this browser</small>
          </div>
        </header>
        {settings ? (
          <>
            <div className="toolbar line">
              <h2>Schedule codes</h2>
              {!guest && (
                <button
                  className="primary"
                  onClick={() => {
                    setHex(palette[0])
                    add(true)
                  }}
                >
                  <Plus />
                  Add code
                </button>
              )}
            </div>
            <div className="frame">
              <table className="settings">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Утга</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((item) => (
                    <tr key={item.code}>
                      <td>
                        <Badge item={item} />
                      </td>
                      <td lang="mn">{item.mn}</td>
                      <td>{item.en}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="toolbar line">
              <div className="actions">
                <div className="control date">
                  <button
                    aria-label="Previous month"
                    disabled={!month}
                    onClick={() => {
                      grid.reset()
                      change(month - 1)
                    }}
                  >
                    <ChevronLeft />
                  </button>
                  <label>
                    {months[month]} {year}
                    <select
                      aria-label="Month"
                      value={month}
                      onChange={(e) => {
                        grid.reset()
                        change(+e.target.value)
                      }}
                    >
                      {months.map((m, i) => (
                        <option value={i} key={m}>
                          {m} {year}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    aria-label="Next month"
                    disabled={month === 11}
                    onClick={() => {
                      grid.reset()
                      change(month + 1)
                    }}
                  >
                    <ChevronRight />
                  </button>
                </div>
                {today.getFullYear() === year && (
                  <button
                    className="control jump"
                    onClick={() => {
                      if (month === today.getMonth()) jumpToToday()
                      else {
                        grid.reset()
                        change(today.getMonth())
                      }
                    }}
                  >
                    Today ·{' '}
                    {today.toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </button>
                )}
              </div>
              <div className="filters">
                {manager && (
                  <button className="primary" onClick={() => showTeam(true)}>
                    <Users />
                    Manage team
                  </button>
                )}
                <label className="control">
                  <Search />
                  <input
                    type="search"
                    placeholder="Search employees"
                    aria-label="Search employees"
                    value={query}
                    onChange={(e) => {
                      grid.reset()
                      search(e.target.value)
                    }}
                  />
                </label>
                <DepartmentFilter
                  names={names}
                  selected={selected}
                  onChange={(next) => {
                    grid.reset()
                    filter(next.length === names.length ? null : next)
                  }}
                />
              </div>
            </div>
            <div className="frame" ref={frame} key={month}>
              <table className="schedule">
                <thead>
                  <tr>
                    <th rowSpan={3} className="dept" aria-label="Department" />
                    <th rowSpan={3} className="dept team-col">
                      Team
                    </th>
                    <th rowSpan={3} className="name">
                      Employee name
                    </th>
                    <th rowSpan={3} className="reg">
                      Register no.
                    </th>
                    <th rowSpan={3} className="phone">
                      Phone number
                    </th>
                    <th className="month" colSpan={days.length}>
                      {months[month]}
                    </th>
                  </tr>
                  <tr>
                    {days.map((d) => (
                      <th key={d.day} className={d.css}>
                        {d.label}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {days.map((d) => (
                      <th
                        key={d.day}
                        aria-current={d.css === 'today' ? 'date' : undefined}
                        className={d.css}
                      >
                        {d.day}
                      </th>
                    ))}
                  </tr>
                </thead>
                {groups.map((g) => (
                  <tbody key={g.name} className={'group' + g.index}>
                    {g.employees.map((employee, i) => (
                      <tr
                        key={employee.id}
                        {...drag.destination(employee.unit)}
                      >
                        {!i && (
                          <th rowSpan={g.employees.length} className="dept">
                            <span>
                              {manager ? (
                                <button
                                  className="rename"
                                  aria-label={'Rename department ' + g.name}
                                  onClick={() =>
                                    edit({ kind: 'department', name: g.name })
                                  }
                                >
                                  {g.name}
                                  <Pencil />
                                </button>
                              ) : (
                                g.name
                              )}
                            </span>
                          </th>
                        )}
                        {g.employees[i - 1]?.team !== employee.team && (
                          <th
                            className="dept team-col"
                            rowSpan={
                              g.employees.filter(
                                (w) => w.team === employee.team,
                              ).length
                            }
                          >
                            <span>
                              {manager ? (
                                <button
                                  className="rename"
                                  aria-label={
                                    'Rename team ' +
                                    employee.team +
                                    ' in ' +
                                    g.name
                                  }
                                  onClick={() =>
                                    edit({ kind: 'team', unit: employee.unit })
                                  }
                                >
                                  {employee.team}
                                  <Pencil />
                                </button>
                              ) : (
                                employee.team
                              )}
                            </span>
                          </th>
                        )}
                        <th className="name" title={employee.name}>
                          {manager ? (
                            <button
                              className="rename"
                              {...drag.source(employee)}
                              aria-label={'Edit worker ' + employee.name}
                              onClick={() =>
                                edit({
                                  kind: 'worker',
                                  worker: roster.workers.find(
                                    (w) => w.id === employee.id,
                                  )!,
                                })
                              }
                            >
                              <span>{employee.name}</span>
                              <Pencil />
                            </button>
                          ) : (
                            employee.name
                          )}
                        </th>
                        <td className="reg">{employee.register}</td>
                        <td className="phone" title={employee.phone}>
                          {employee.phone || '—'}
                        </td>
                        {days.map((d) => {
                          const key = employee.id + '-' + d.index
                          const code = changes[key] ?? employee.days[d.index]
                          const item = lookup[code]
                          const label =
                            employee.name + ' · ' + months[month] + ' ' + d.day
                          return (
                            <td key={key} className={d.css}>
                              <button
                                className={code.length > 3 ? 'long' : ''}
                                style={codeStyle(item?.color)}
                                title={
                                  item?.en ||
                                  (guest ? 'No shift' : 'Assign code')
                                }
                                aria-label={label + ' ' + (code || 'Empty')}
                                disabled={guest}
                                {...(guest
                                  ? {}
                                  : grid.props({
                                      row: rows.indexOf(employee),
                                      col: d.day - 1,
                                    }))}
                              >
                                {code}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
              {!groups.length && (
                <p className="empty">
                  {selected.length
                    ? 'No employees match your filters.'
                    : 'Choose a department to see its schedule.'}
                </p>
              )}
            </div>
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
      {problem && (
        <Modal title="Can’t save this shift" close={() => error('')}>
          <p role="alert">{problem}</p>
          <button className="primary" onClick={() => error('')}>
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
                  filter([batch.workers[0].department])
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
        <Modal title="Help & shortcuts" close={() => showHelp(false)}>
          <div className="guide">
            <b>{guest ? 'Find a shift' : 'Change a shift'}</b>
            {guest ? (
              <p>
                Search by name, register number or phone. Hover over a code to
                see what it means.
              </p>
            ) : (
              <>
                <p>
                  Click a day twice to pick a code. For several days, drag
                  across the cells and choose <strong>Assign code</strong>.
                </p>
                <dl>
                  {[
                    ['Extend selection', 'Shift + click'],
                    ['Move shifts', 'Drag selected cells'],
                    ['Copy shifts', 'Ctrl + drag'],
                    ['Clear shifts', 'Delete or Backspace'],
                    ['Deselect', 'Esc'],
                    ['Undo', 'Ctrl + Z'],
                    ['Redo', 'Ctrl + Y or Ctrl + Shift + Z'],
                  ].map(([label, key]) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{key}</dd>
                    </div>
                  ))}
                </dl>
                <p>
                  On Mac, use ⌘ for Ctrl. You can undo up to 100 changes until
                  you reload the page.
                </p>
                <details>
                  <summary>Why can’t I save a shift?</summary>
                  <p>
                    Use UB on weekdays only. Between R+T and S+T, Nomad fills
                    blank days with S. Clear any other codes first.
                  </p>
                </details>
                <details>
                  <summary>Add a schedule code</summary>
                  <p>
                    In Settings, choose <strong>Add code</strong>. Enter both
                    descriptions and pick a color or type a hex value like
                    #12AB34.
                  </p>
                </details>
                <details>
                  <summary>Manage people and teams</summary>
                  <p>
                    {!manager && 'Switch to Manager under your initials. '}Open{' '}
                    <strong>Manage team</strong> to add workers, import Excel
                    files or create teams. Each new department needs a team.
                  </p>
                  <p>
                    Click a name to edit it. Drag a worker to another team, then
                    choose <strong>Move worker</strong>. You can only delete
                    empty teams and departments.
                  </p>
                </details>
              </>
            )}
            <details>
              <summary>Switch access levels</summary>
              <p>
                Click your initials and choose an access level. Guests can only
                view the schedule.
              </p>
            </details>
            <details>
              <summary>Where are my changes saved?</summary>
              <p>
                Only in this browser on this device. Other people won’t see your
                changes.
              </p>
            </details>
          </div>
        </Modal>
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
        <Modal title="Add code" close={() => add(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const values = new FormData(e.currentTarget)
              const code = String(values.get('code')).trim().toUpperCase()
              if (lookup[code]) return alert('That code is taken. Try another.')
              if (
                log.commit<Entry[]>(
                  'code addition',
                  extra,
                  [
                    ...extra,
                    {
                      code,
                      mn: String(values.get('mn')).trim(),
                      en: String(values.get('en')).trim(),
                      color: hex,
                    },
                  ],
                  saveCodes,
                )
              )
                add(false)
            }}
          >
            <label>
              <span>Code</span>
              <input
                name="code"
                required
                maxLength={5}
                pattern="[A-Za-z0-9+]{1,5}"
                title="Use letters, numbers or +"
              />
            </label>
            <label>
              <span>Утга</span>
              <input name="mn" required pattern=".*\S.*" />
            </label>
            <label>
              <span>Description</span>
              <input name="en" required pattern=".*\S.*" />
            </label>
            <fieldset>
              <legend>Color</legend>
              {palette.map((color, i) => (
                <input
                  key={color}
                  type="radio"
                  aria-label={'Color ' + (i + 1)}
                  name="preset"
                  value={color}
                  checked={hex.toLowerCase() === color}
                  onChange={() => setHex(color)}
                  style={{ background: color }}
                />
              ))}
            </fieldset>
            <label htmlFor="hex-color">
              <span>Hex color</span>
              <div className="hex">
                <input
                  aria-label="Custom color"
                  type="color"
                  value={/^#[a-f0-9]{6}$/i.test(hex) ? hex : palette[0]}
                  onChange={(e) => setHex(e.target.value)}
                />
                <input
                  id="hex-color"
                  required
                  pattern="#[0-9a-fA-F]{6}"
                  placeholder="#12AB34"
                  value={hex}
                  onChange={(e) => setHex(e.target.value)}
                />
              </div>
            </label>
            <button className="primary">Add code</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
