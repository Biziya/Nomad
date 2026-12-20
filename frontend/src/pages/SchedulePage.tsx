import { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { scrollToToday } from '../app/shortcuts'
import { ScheduleToolbar } from '../schedule/ScheduleToolbar'
import { useGridClipboard } from '../schedule/useRange'
import { useArrange } from '../schedule/useArrange'
import { scheduleMode } from '../schedule/mode'
import { ScheduleTable } from '../schedule/ScheduleTable'
import { SelectionBar } from '../schedule/SelectionBar'
import { CodePicker, pickerTitle } from '../schedule/CodePicker'
import { dateOf, months, today, thisYear } from '../schedule/calendar'

/** The month grid: toolbar, selection bar, table and the code picker. */
export function SchedulePage() {
  const w = useWorkspace()
  const { grid, guest, month, year } = w
  const frame = useRef<HTMLDivElement>(null)
  const jumpToToday = () => scrollToToday(frame.current)
  const restart = useRestart()
  const [arranging, setArranging] = useState(false)
  const filtered =
    !!w.query.trim() ||
    w.selected !== w.roster.departments ||
    w.columnFilters.active
  const { active, canEdit, canEditPeople, toggleTitle } = scheduleMode(
    w.role,
    filtered,
    arranging,
  )
  useGridClipboard(grid, !canEdit, Object.keys(w.lookup), w.notify)
  if (arranging && !active) setArranging(false)
  const arrange = useArrange(w.roster, w.team.drag, (next) => {
    if (active && !w.saver.saving)
      w.team.updateRoster(next, 'Order updated.', 'schedule order')
  })
  useEffect(() => {
    if (year === thisYear && month === today.getMonth()) jumpToToday()
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- only a new month should scroll to today
  }, [year, month])
  return (
    <>
      <ScheduleToolbar
        arrange={
          w.manager
            ? {
                active,
                title: toggleTitle,
                disabled: filtered,
                toggle: () => {
                  grid.reset()
                  setArranging(!active)
                },
              }
            : undefined
        }
        month={month}
        year={year}
        go={w.years.go}
        reset={grid.reset}
        jumpToToday={jumpToToday}
        query={w.query}
        search={w.search}
        names={w.roster.departments}
        selected={w.selected}
        filter={w.filter}
        clearFilters={
          w.columnFilters.active ? w.columnFilters.clear : undefined
        }
      />
      <SelectionBar
        guest={guest}
        controls={w.controls}
        employees={w.rows.length}
        count={grid.count}
        selecting={!!grid.range}
        edit={() => grid.edit(true)}
        clear={() => grid.assign('')}
        deselect={grid.reset}
      />
      <ScheduleTable
        arrange={active ? arrange : undefined}
        frame={frame}
        month={month}
        groups={w.groups}
        days={w.days}
        canEditPeople={canEditPeople}
        canEdit={canEdit}
        guest={guest}
        drag={w.team.drag}
        grid={grid}
        edit={w.team.setTarget}
        changes={w.cells}
        lookup={w.lookup}
        selected={w.selected}
        touched={w.touched}
        conflicts={w.saver.conflicts}
        exceptions={w.view.exceptions}
        filters={w.columnFilters}
      />
      {canEdit && grid.editing && (
        <CodePicker
          title={pickerTitle(grid.range, grid.count, w.rows, months[month])}
          entries={w.entries}
          current={grid.code}
          count={grid.count}
          assign={grid.assign}
          close={() => grid.edit(false)}
          restart={restart}
        />
      )}
    </>
  )
}

/**
 * Restart cycle from this day: for one selected day of one person with a
 * roster, managers can start the roster again from that day (a new cycle
 * start). Earlier days keep their codes; it is an undoable edit like any other.
 */
function useRestart() {
  const { grid, manager, rows, days, year, roster, team } = useWorkspace()
  const at = grid.range?.start
  const person = at && grid.count === 1 ? rows[at.row]?.worker : undefined
  if (!manager || !at || !person?.roster) return undefined
  const date = dateOf(year, days[0].index + at.col)
  return () => {
    const next = {
      ...roster,
      workers: roster.workers.map((w) =>
        w.id === person.id ? { ...w, cycleStart: date } : w,
      ),
    }
    if (team.updateRoster(next, 'Cycle restarted.', 'cycle restart'))
      grid.edit(false)
  }
}
