import { ChevronLeft, ChevronRight, Users, Search } from 'lucide-react'
import { DepartmentFilter } from './DepartmentFilter'
import {
  months,
  today,
  thisYear,
  firstYear,
  lastYear,
  stepMonth,
} from './calendar'
type Props = {
  month: number
  year: number
  /** Opens a month, maybe in another year (which asks about unsaved changes). */
  go: (to: { year: number; month: number }) => void
  reset: () => void
  jumpToToday: () => void
  manager: boolean
  showTeam: (v: boolean) => void
  query: string
  search: (v: string) => void
  names: string[]
  selected: string[]
  filter: (v: string[] | null) => void
}
export function ScheduleToolbar({
  month,
  year,
  go,
  reset,
  jumpToToday,
  manager,
  showTeam,
  query,
  search,
  names,
  selected,
  filter,
}: Props) {
  return (
    <div className="toolbar line">
      <div className="actions">
        <div className="control date bg-canvas">
          <button
            className="text-primary enabled:hover:bg-primary-soft"
            aria-label="Previous month"
            disabled={year === firstYear && !month}
            onClick={() => go(stepMonth(year, month, -1))}
          >
            <ChevronLeft />
          </button>
          <label className="rounded py-1 hover:bg-primary-soft">
            {months[month]} {year}
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => go({ year, month: +e.target.value })}
            >
              {months.map((m, i) => (
                <option value={i} key={m}>
                  {m} {year}
                </option>
              ))}
            </select>
          </label>
          <button
            className="text-primary enabled:hover:bg-primary-soft"
            aria-label="Next month"
            disabled={year === lastYear && month === 11}
            onClick={() => go(stepMonth(year, month, 1))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="control date bg-canvas" role="group" aria-label="Year">
          <button
            className="text-primary enabled:hover:bg-primary-soft"
            aria-label="Previous year"
            disabled={year === firstYear}
            onClick={() => go({ year: year - 1, month })}
          >
            <ChevronLeft />
          </button>
          <span className="px-1 font-semibold tabular-nums">{year}</span>
          <button
            className="text-primary enabled:hover:bg-primary-soft"
            aria-label="Next year"
            disabled={year === lastYear}
            onClick={() => go({ year: year + 1, month })}
          >
            <ChevronRight />
          </button>
        </div>
        <button
          className="control border-primary-line bg-primary-soft font-semibold text-primary before:size-[7px] before:rounded-full before:bg-primary hover:bg-primary-soft"
          onClick={() => {
            if (year === thisYear && month === today.getMonth()) jumpToToday()
            else go({ year: thisYear, month: today.getMonth() })
          }}
        >
          Today ·{' '}
          {today.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          })}
        </button>
      </div>
      <div className="filters">
        {manager && (
          <button className="team-button" onClick={() => showTeam(true)}>
            <Users />
            People &amp; teams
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
              reset()
              search(e.target.value)
            }}
          />
        </label>
        <DepartmentFilter
          names={names}
          selected={selected}
          onChange={(next) => {
            reset()
            filter(next.length === names.length ? null : next)
          }}
        />
      </div>
    </div>
  )
}
