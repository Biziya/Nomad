import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Entry } from '../data'
import type { Changes, Employee } from '../schedule/range'
import { months, monthDays } from '../schedule/calendar'
import { codeStyle } from './Badge'

/** A day's code with the given edits on top. */
const value = (changes: Changes, person: Employee, day: number) =>
  changes[person.id + '-' + day] ?? person.days[day] ?? ''

/**
 * A read-only month of the schedule showing what a fill or an import would
 * do: changed days are outlined, and hovering one shows old → new. Only
 * months with a change can be opened.
 */
export function MonthPreview({
  people,
  before,
  after,
  year,
  lookup,
}: {
  people: Employee[]
  /** The unsaved cells now; after is the same plus the new ones. */
  before: Changes
  after: Changes
  year: number
  lookup: Record<string, Entry>
}) {
  const changedMonths = useMemo(() => {
    const found = new Set<number>()
    for (const key of Object.keys(after)) {
      if (after[key] === before[key]) continue
      const day = Number(key.slice(key.lastIndexOf('-') + 1))
      found.add(new Date(year, 0, day + 1).getMonth())
    }
    return [...found].sort((a, b) => a - b)
  }, [before, after, year])
  const [picked, pick] = useState<number | null>(null)
  const month = changedMonths.includes(picked ?? -1)
    ? (picked as number)
    : changedMonths[0]
  const days = useMemo(
    () => (month === undefined ? [] : monthDays(year, month)),
    [year, month],
  )
  if (month === undefined)
    return <p className="preview-empty">Nothing would change.</p>

  const at = changedMonths.indexOf(month)
  const count = people.reduce(
    (sum, p) =>
      sum +
      days.filter((d) => value(after, p, d.index) !== value(before, p, d.index))
        .length,
    0,
  )
  return (
    <div className="month-preview">
      <div className="line">
        <div className="actions gap-1">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous changed month"
            disabled={at === 0}
            onClick={() => pick(changedMonths[at - 1])}
          >
            <ChevronLeft />
          </button>
          <strong>
            {months[month]} {year}
          </strong>
          <button
            type="button"
            className="icon-button"
            aria-label="Next changed month"
            disabled={at === changedMonths.length - 1}
            onClick={() => pick(changedMonths[at + 1])}
          >
            <ChevronRight />
          </button>
        </div>
        <span className="text-muted">
          {count} {count === 1 ? 'day changes' : 'days change'} this month
        </span>
      </div>
      <div className="preview-frame">
        <table>
          <thead>
            <tr>
              <th className="name">Employee</th>
              {days.map((d) => (
                <th key={d.index} className={d.css}>
                  {d.label}
                  <br />
                  {d.day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <th className="name">{p.name}</th>
                {days.map((d) => {
                  const old = value(before, p, d.index)
                  const code = value(after, p, d.index)
                  const changed = code !== old
                  return (
                    <td
                      key={d.index}
                      className={d.css}
                      style={codeStyle(lookup[code]?.color)}
                      data-changed={changed || undefined}
                      title={
                        changed
                          ? (old || 'Empty') + ' → ' + (code || 'Empty')
                          : undefined
                      }
                    >
                      {code}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
