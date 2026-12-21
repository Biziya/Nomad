import { unitKey, type touchedGroups } from '../app/rosterChanges'
import type { Roster } from '../team/team'
import { scheduleBlocks } from './blocks'
import type { AddTarget } from './ScheduleAdd'
import { Pencil, Plus } from 'lucide-react'
import { DayCells, rowRange } from './DayCells'
import { columnCodes, renderDays } from './window'
import { useRowWindow } from './useRowWindow'
import { useMemo, useState, type RefObject } from 'react'
import { type monthDays } from './calendar'
import type { groupWorkers } from './groups'
import type { useRange } from './useRange'
import type { EditTarget } from '../team/RosterDialog'
import type { Entry } from '../data'
import { ScheduleHead } from './ScheduleHead'
import type { ScheduleFilters } from './useScheduleFilters'
import type { useArrange } from './useArrange'
export type ScheduleTableProps = {
  mode?: string
  roster?: Roster
  add?: (target: AddTarget) => void
  arrange?: ReturnType<typeof useArrange>
  frame: RefObject<HTMLDivElement | null>
  month: number
  groups: ReturnType<typeof groupWorkers>
  days: ReturnType<typeof monthDays>
  canEditPeople: boolean
  canEdit: boolean
  guest: boolean
  grid: ReturnType<typeof useRange>
  edit: (t: EditTarget) => void
  changes: Record<string, string>
  lookup: Record<string, Entry>
  selected: string[]
  /** People added or edited and not saved yet. */
  marked: ReturnType<typeof touchedGroups>
  touched: Set<string>
  /** Cells ("id-day") someone else changed first; outlined in red. */
  conflicts: Set<string>
  /** Days ("id-day") that differ from the person's roster; a small corner mark. */
  exceptions: Set<string>
  /** The column filters in the header. */
  filters: ScheduleFilters
}
export function ScheduleTable({
  mode,
  arrange,
  roster,
  add,
  frame,
  month,
  groups,
  days,
  canEditPeople,
  canEdit,
  guest,
  grid,
  edit,
  changes,
  lookup,
  selected,
  marked,
  touched,
  conflicts,
  exceptions,
  filters,
}: ScheduleTableProps) {
  const workers = useMemo(() => groups.flatMap((g) => g.employees), [groups])
  const blocks = useMemo(() => scheduleBlocks(groups, roster), [groups, roster])
  const range = useRowWindow(frame, workers.length, month, blocks)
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
        data-mode={mode === 'view' ? undefined : mode}
        onMouseMove={add ? showAddButtons : undefined}
        onMouseLeave={clearAddButtons}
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
        {blocks.map((g) => (
          <tbody key={g.name} className={'group' + g.index}>
            {g.rows.map(({ employee, unit, span }, i) => (
              <tr
                key={employee?.id ?? 'empty-' + unit.name}
                data-worker-index={employee?.row}
                {...arrange?.row(unit, employee?.worker)}
              >
                {!i && (
                  <th
                    rowSpan={g.rows.length}
                    className="dept"
                    data-unsaved={
                      (!guest && marked.departments.has(g.name)) || undefined
                    }
                    {...arrange?.destination({
                      kind: 'department',
                      name: g.name,
                    })}
                  >
                    <span>
                      {canEditPeople ? (
                        <button
                          className="rename"
                          {...arrange?.handle({
                            kind: 'department',
                            name: g.name,
                          })}
                          aria-label={'Rename department ' + g.name}
                          onClick={() =>
                            edit({ kind: 'department', name: g.name })
                          }
                        >
                          {g.name}
                          {!arrange && <Pencil />}
                        </button>
                      ) : (
                        g.name
                      )}
                    </span>
                    {add && (
                      <button
                        className="add-edge"
                        aria-label={'Add in ' + g.name}
                        onClick={() =>
                          add({
                            kind: 'menu',
                            unit: g.rows[g.rows.length - 1].unit,
                          })
                        }
                      >
                        <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    )}
                  </th>
                )}
                {span > 0 && (
                  <th
                    className="dept team-col"
                    title={unit.name}
                    data-unsaved={
                      (!guest &&
                        marked.teams.has(unitKey(g.name, unit.name))) ||
                      undefined
                    }
                    {...arrange?.destination({
                      kind: 'team',
                      unit,
                    })}
                    rowSpan={span}
                  >
                    <span>
                      {canEditPeople ? (
                        <button
                          className="rename"
                          {...arrange?.handle({ kind: 'team', unit })}
                          aria-label={
                            'Rename team ' + unit.name + ' in ' + g.name
                          }
                          onClick={() => edit({ kind: 'team', unit })}
                        >
                          {unit.name}
                          {!arrange && <Pencil />}
                        </button>
                      ) : (
                        unit.name
                      )}
                    </span>
                    {add && (
                      <button
                        className="add-edge"
                        aria-label={
                          'New worker in ' + unit.name + ' in ' + g.name
                        }
                        onClick={() => add({ kind: 'Worker', unit })}
                      >
                        <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                      </button>
                    )}
                  </th>
                )}
                {!employee ? (
                  <td
                    className="h-[38px] text-left pl-2 text-muted"
                    colSpan={days.length + 4}
                  >
                    No workers
                  </td>
                ) : (
                  <>
                    <td
                      className="title"
                      title={employee.jobTitle || undefined}
                    >
                      <span>{employee.jobTitle || '—'}</span>
                    </td>
                    <th
                      className="name"
                      title={employee.name}
                      data-unsaved={
                        (!guest && touched.has(employee.id)) || undefined
                      }
                    >
                      <div className="flex items-center gap-[3px]">
                        {canEditPeople ? (
                          <button
                            className="rename"
                            {...arrange?.handle({
                              kind: 'person',
                              worker: employee.worker,
                            })}
                            aria-label={'Edit worker ' + employee.name}
                            onClick={() =>
                              edit({
                                kind: 'worker',
                                worker: employee.worker,
                              })
                            }
                          >
                            <span>{employee.short}</span>
                            {!arrange && <Pencil />}
                          </button>
                        ) : (
                          <span>{employee.short}</span>
                        )}
                        {employee.worker.roster && (
                          <small
                            className="roster-tag"
                            title={'Roster ' + employee.worker.roster}
                          >
                            {employee.worker.roster}
                          </small>
                        )}
                      </div>
                    </th>
                    <td className="reg" title={employee.workerId}>
                      {employee.workerId || '—'}
                    </td>
                    <td className="phone" title={employee.phone}>
                      {employee.phone}
                    </td>
                    {!renderDays(
                      employee.row,
                      workers.length,
                      range,
                      pinned,
                    ) ? (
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
                  </>
                )}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {!blocks.length && (
        <p className="empty">
          {selected.length
            ? 'No employees match your filters.'
            : 'Choose a department to see its schedule.'}
        </p>
      )}
    </div>
  )
}

function clearAddButtons(e: React.MouseEvent<HTMLTableElement>) {
  e.currentTarget
    .querySelectorAll('[data-near]')
    .forEach((el) => el.removeAttribute('data-near'))
}
function showAddButtons(e: React.MouseEvent<HTMLTableElement>) {
  const body = (e.target as Element).closest('tbody')
  clearAddButtons(e)
  if (!body) return
  for (const cell of body.querySelectorAll('th.dept')) {
    const { bottom, top } = cell.getBoundingClientRect()
    if (e.clientY >= Math.max(top, bottom - 25) && e.clientY <= bottom)
      cell.setAttribute('data-near', '')
  }
}
