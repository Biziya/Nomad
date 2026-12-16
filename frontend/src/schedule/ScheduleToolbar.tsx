import { ChevronLeft, ChevronRight, Users, Search } from 'lucide-react'
import { DepartmentFilter } from './DepartmentFilter'
import { months, year, today } from './calendar'
type Props = {
  month: number
  change: (month: number) => void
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
  change,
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
            className="text-primary enabled:hover:bg-emerald-50"
            aria-label="Previous month"
            disabled={!month}
            onClick={() => {
              reset()
              change(month - 1)
            }}
          >
            <ChevronLeft />
          </button>
          <label className="rounded py-1 hover:bg-emerald-50">
            {months[month]} {year}
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => {
                reset()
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
            className="text-primary enabled:hover:bg-emerald-50"
            aria-label="Next month"
            disabled={month === 11}
            onClick={() => {
              reset()
              change(month + 1)
            }}
          >
            <ChevronRight />
          </button>
        </div>
        {today.getFullYear() === year && (
          <button
            className="control border-[#b5e4d6] bg-[#effbf7] font-semibold text-primary before:size-[7px] before:rounded-full before:bg-primary hover:bg-[#eaf6f2]"
            onClick={() => {
              if (month === today.getMonth()) jumpToToday()
              else {
                reset()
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
          <button className="team-button" onClick={() => showTeam(true)}>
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
