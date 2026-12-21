import type { ReactNode } from 'react'
import { ColumnFilter } from '../components/ColumnFilter'
import { months, type monthDays } from './calendar'
import type { ScheduleFilters } from './useScheduleFilters'

// Keep the next sticky column flush with the widest visible job title.
function trackTitleWidth(cell: HTMLTableCellElement | null) {
  const table = cell?.closest('table')
  if (!cell || !table) return
  const update = () =>
    table.style.setProperty(
      '--title',
      cell.getBoundingClientRect().width + 'px',
    )
  update()
  const observer = new ResizeObserver(update)
  observer.observe(cell)
  return () => observer.disconnect()
}

/** One filterable column name, with the shared filter menu (Show all / Hide all). */
function Filtered({
  column,
  label,
  filters,
  children,
}: {
  column: string
  label: string
  filters: ScheduleFilters
  children?: ReactNode
}) {
  return (
    <span className="header-cell">
      {children}
      <ColumnFilter
        label={label}
        values={filters.values(column)}
        chosen={filters.filters[column]}
        onApply={(chosen) => filters.filter(column, chosen)}
        allLabel="Show all"
        noneLabel="Hide all"
      />
    </span>
  )
}

/**
 * The schedule's header rows: Department | Team | Job title | Employee name |
 * Worker ID | Phone, each with a filter (except the phone), then the
 * month, weekday letters and day numbers (with the codes used that day when
 * rows are windowed).
 */
export function ScheduleHead({
  month,
  days,
  widths,
  filters,
}: {
  month: number
  days: ReturnType<typeof monthDays>
  widths: string[][] | null
  filters: ScheduleFilters
}) {
  const props = { filters }
  return (
    <thead>
      <tr>
        <th rowSpan={3} className="dept" aria-label="Department">
          <Filtered column="department" label="Department" {...props} />
        </th>
        <th rowSpan={3} className="dept team-col">
          <Filtered column="team" label="Team" {...props}>
            Team
          </Filtered>
        </th>
        <th rowSpan={3} className="title" ref={trackTitleWidth}>
          <Filtered column="jobTitle" label="Job title" {...props}>
            Job title
          </Filtered>
        </th>
        <th rowSpan={3} className="name">
          <Filtered column="name" label="Employee name" {...props}>
            Employee name
          </Filtered>
        </th>
        <th rowSpan={3} className="reg">
          <Filtered column="workerId" label="Worker ID" {...props}>
            Worker ID
          </Filtered>
        </th>
        <th rowSpan={3} className="phone">
          Phone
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
            {widths && (
              <span className="column-codes" aria-hidden="true">
                {widths[d.day - 1].map((code) => (
                  <span key={code} className={code.length > 3 ? 'long' : ''}>
                    {code}
                  </span>
                ))}
              </span>
            )}
          </th>
        ))}
      </tr>
    </thead>
  )
}
