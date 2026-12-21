import { Pencil } from 'lucide-react'
import { bounds, includes, type Range } from './range'
import { columnCodes, renderDays } from './window'
import { useRowWindow } from './useRowWindow'
import { memo, useMemo, useState, type RefObject } from 'react'
import { months, type monthDays } from './calendar'
import type { groupWorkers } from './groups'
import type { useRange } from './useRange'
import type { useWorkerDrag } from '../team/useWorkerDrag'
import type { EditTarget } from '../team/RosterDialog'
import type { Entry } from '../data'
import { codeStyle } from '../components/Badge'
import { ScheduleHead } from './ScheduleHead'
import type { ScheduleFilters } from './useScheduleFilters'
import type { useArrange } from './useArrange'
type Props = {
  arrange?: ReturnType<typeof useArrange>
  frame: RefObject<HTMLDivElement | null>
  month: number
  groups: ReturnType<typeof groupWorkers>
  days: ReturnType<typeof monthDays>
  canEditPeople: boolean
  canEdit: boolean
  guest: boolean
  drag: ReturnType<typeof useWorkerDrag>
  grid: ReturnType<typeof useRange>
  edit: (t: EditTarget) => void
  changes: Record<string, string>
  lookup: Record<string, Entry>
  selected: string[]
  /** People added or edited and not saved yet. */
  touched: Set<string>
  /** Cells ("id-day") someone else changed first; outlined in red. */
  conflicts: Set<string>
  /** Days ("id-day") that differ from the person's roster; a small corner mark. */
  exceptions: Set<string>
  /** The column filters in the header. */
  filters: ScheduleFilters
}
export function ScheduleTable({
  arrange,
  frame,
  month,
  groups,
  days,
  canEditPeople,
  canEdit,
  guest,
  drag,
  grid,
  edit,
  changes,
  lookup,
  selected,
  touched,
  conflicts,
  exceptions,
  filters,
}: Props) {
  const workers = useMemo(() => groups.flatMap((g) => g.employees), [groups])
  const range = useRowWindow(frame, workers.length, month)
  const windowed = !!range
  const widths = useMemo(
    () => (windowed ? columnCodes(workers, days, changes) : null),
    [windowed, workers, days, changes],
  )
  const [pinned, setPinned] = useState<number | null>(null)
  function pin(event: React.SyntheticEvent) {
    if (!windowed || !(event.target instanceof Element)) return
    // Manager controls in sticky columns also participate in Tab order.
    const row = event.target.closest('tr')?.dataset.workerIndex
    if (row !== undefined) setPinned(Number(row))
  }
  return (
    <div className="frame min-h-[150px]" ref={frame} key={month}>
      <table
        className="schedule"
        onFocus={pin}
        onGotPointerCapture={pin}
        {...(canEdit ? grid.events : {})}
      >
        <ScheduleHead
          month={month}
          days={days}
          widths={widths}
          filters={filters}
        />
        {groups.map((g) => (
          <tbody key={g.name} className={'group' + g.index}>
            {g.employees.map((employee, i) => (
              <tr
                key={employee.id}
                data-worker-index={employee.row}
                {...(arrange
                  ? arrange.destination({
                      kind: 'person',
                      worker: employee.worker,
                    })
                  : drag.destination(employee.unit))}
              >
                {!i && (
                  <th
                    rowSpan={g.employees.length}
                    className="dept"
                    {...arrange?.destination({
                      kind: 'department',
                      name: g.name,
                    })}
                  >
                    {arrange?.handle({ kind: 'department', name: g.name })}
                    <span>
                      {canEditPeople ? (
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
                    {...arrange?.destination({
                      kind: 'team',
                      unit: employee.unit,
                    })}
                    rowSpan={
                      g.employees.filter((w) => w.team === employee.team).length
                    }
                  >
                    {arrange?.handle({ kind: 'team', unit: employee.unit })}
                    <span>
                      {canEditPeople ? (
                        <button
                          className="rename"
                          aria-label={
                            'Rename team ' + employee.team + ' in ' + g.name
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
                <td className="title" title={employee.jobTitle || undefined}>
                  {employee.jobTitle || '—'}
                </td>
                <th
                  className="name"
                  title={employee.name}
                  data-unsaved={touched.has(employee.id) || undefined}
                >
                  {arrange?.handle({ kind: 'person', worker: employee.worker })}
                  {canEditPeople ? (
                    <button
                      className="rename"
                      {...drag.source(employee)}
                      aria-label={'Edit worker ' + employee.name}
                      onClick={() =>
                        edit({
                          kind: 'worker',
                          worker: employee.worker,
                        })
                      }
                    >
                      <span>{employee.short}</span>
                      <Pencil />
                    </button>
                  ) : (
                    <span aria-label={employee.name}>{employee.short}</span>
                  )}
                  {employee.worker.roster && (
                    <small
                      className="roster-tag"
                      title={'Roster ' + employee.worker.roster}
                    >
                      {employee.worker.roster}
                    </small>
                  )}
                </th>
                <td className="reg">{employee.workerId || '—'}</td>
                <td className="phone" title={employee.phone}>
                  {employee.phone || '—'}
                </td>
                {!renderDays(employee.row, workers.length, range, pinned) ? (
                  <td colSpan={days.length} aria-hidden="true">
                    <div className="day-spacer" />
                  </td>
                ) : (
                  <DayCells
                    employee={employee}
                    month={month}
                    days={days}
                    lookup={lookup}
                    guest={guest}
                    canEdit={canEdit}
                    changes={changes}
                    conflicts={conflicts}
                    exceptions={exceptions}
                    selection={rowRange(grid.range, employee.row)}
                    drop={rowRange(grid.target, employee.row)}
                  />
                )}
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
  )
}

function rowRange(range: Range | null, row: number) {
  if (!range) return null
  const { top, bottom } = bounds(range)
  return row >= top && row <= bottom ? range : null
}
type CellProps = Pick<
  Props,
  | 'days'
  | 'lookup'
  | 'changes'
  | 'conflicts'
  | 'exceptions'
  | 'guest'
  | 'month'
  | 'canEdit'
> & {
  employee: Props['groups'][number]['employees'][number]
  selection: Range | null
  drop: Range | null
}
const DayCells = memo(
  function DayCells({
    days,
    employee,
    month,
    lookup,
    changes,
    conflicts,
    exceptions,
    guest,
    canEdit,
    selection,
    drop,
  }: CellProps) {
    return days.map((d) => {
      const key = employee.id + '-' + d.index
      const code = changes[key] ?? employee.days[d.index]
      const item = lookup[code]
      const label = employee.name + ' · ' + months[month] + ' ' + d.day
      const unsaved = !guest && code !== (employee.days[d.index] ?? '')
      return (
        <td key={key} className={d.css}>
          <button
            className={code.length > 3 ? 'long' : ''}
            style={codeStyle(item?.color)}
            title={item?.en || (canEdit ? 'Assign code' : 'No shift')}
            aria-label={
              label + ' ' + (code || 'Empty') + (unsaved ? ', unsaved' : '')
            }
            data-unsaved={unsaved || undefined}
            data-conflict={conflicts.has(key) || undefined}
            data-exception={exceptions.has(key) || undefined}
            disabled={!canEdit}
            {...(!canEdit
              ? {}
              : {
                  'data-row': employee.row,
                  'data-col': d.day - 1,
                  'aria-pressed': includes(selection, {
                    row: employee.row,
                    col: d.day - 1,
                  }),
                  'data-drop':
                    includes(drop, { row: employee.row, col: d.day - 1 }) ||
                    undefined,
                })}
          >
            {code}
          </button>
        </td>
      )
    })
  },
  (prev, next) => {
    if (
      prev.employee !== next.employee ||
      prev.days !== next.days ||
      prev.month !== next.month ||
      prev.lookup !== next.lookup ||
      prev.guest !== next.guest ||
      prev.canEdit !== next.canEdit ||
      prev.conflicts !== next.conflicts ||
      prev.exceptions !== next.exceptions ||
      prev.selection !== next.selection ||
      prev.drop !== next.drop
    )
      return false
    if (prev.changes === next.changes) return true
    return next.days.every((day) => {
      const key = next.employee.id + '-' + day.index
      return prev.changes[key] === next.changes[key]
    })
  },
)
