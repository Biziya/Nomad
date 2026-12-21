import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Pencil,
  Search,
} from 'lucide-react'
import { DepartmentFilter } from './DepartmentFilter'
import { ExportButton } from './ExportButton'
import { MonthPicker } from './MonthPicker'
import { today, thisYear, firstYear, lastYear, stepMonth } from './calendar'
type Props = {
  arrange?: {
    active: boolean
    title: string
    disabled: boolean
    toggle: () => void
  }
  month: number
  year: number
  /** Opens a month, maybe in another year (asks first if edits are unsaved). */
  go: (to: { year: number; month: number }) => void
  reset: () => void
  jumpToToday: () => void
  query: string
  search: (v: string) => void
  names: string[]
  selected: string[]
  filter: (v: string[] | null) => void
  /** Clears the column filters; only given while one is on. */
  clearFilters?: () => void
}
export function ScheduleToolbar({
  arrange,
  month,
  year,
  go,
  reset,
  jumpToToday,
  query,
  search,
  names,
  selected,
  filter,
  clearFilters,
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
          <MonthPicker year={year} month={month} go={go} />
          <button
            className="text-primary enabled:hover:bg-primary-soft"
            aria-label="Next month"
            disabled={year === lastYear && month === 11}
            onClick={() => go(stepMonth(year, month, 1))}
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
        {arrange && (
          <button
            className="control min-w-[146px] font-semibold aria-checked:border-primary-line aria-checked:bg-primary-soft aria-checked:text-primary"
            role="switch"
            aria-label="Arrange mode"
            aria-checked={arrange.active}
            disabled={arrange.disabled}
            title={arrange.title}
            onClick={arrange.toggle}
          >
            {arrange.active ? <GripVertical /> : <Pencil />}
            {arrange.active ? 'Arrange mode' : 'Edit mode'}
          </button>
        )}
      </div>
      <div className="filters">
        {clearFilters && (
          <button
            type="button"
            className="clear-filters"
            onClick={clearFilters}
          >
            Clear all filters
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
        <ExportButton />
      </div>
    </div>
  )
}
