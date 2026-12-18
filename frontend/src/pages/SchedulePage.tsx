import { useEffect, useRef } from 'react'
import { useWorkspace } from '../app/workspace'
import { scrollToToday } from '../app/shortcuts'
import { ScheduleToolbar } from '../schedule/ScheduleToolbar'
import { ScheduleTable } from '../schedule/ScheduleTable'
import { SelectionBar } from '../schedule/SelectionBar'
import { CodePicker, pickerTitle } from '../schedule/CodePicker'
import { months, today, thisYear } from '../schedule/calendar'

/** The month grid: toolbar, selection bar, table and the code picker. */
export function SchedulePage() {
  const w = useWorkspace()
  const { grid, guest, month, year } = w
  const frame = useRef<HTMLDivElement>(null)
  const jumpToToday = () => scrollToToday(frame.current)
  useEffect(() => {
    if (year === thisYear && month === today.getMonth()) jumpToToday()
  }, [year, month])
  return (
    <>
      <ScheduleToolbar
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
        frame={frame}
        month={month}
        groups={w.groups}
        days={w.days}
        manager={w.manager}
        guest={guest}
        drag={w.team.drag}
        grid={grid}
        edit={w.team.setTarget}
        changes={w.cells}
        lookup={w.lookup}
        selected={w.selected}
        touched={w.touched}
        conflicts={w.autosave.conflicts}
      />
      {!guest && grid.editing && (
        <CodePicker
          title={pickerTitle(grid.range, grid.count, w.rows, months[month])}
          entries={w.entries}
          current={grid.code}
          count={grid.count}
          assign={grid.assign}
          close={() => grid.edit(false)}
        />
      )}
    </>
  )
}
