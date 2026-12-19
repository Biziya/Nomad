import { CircleAlert, TriangleAlert } from 'lucide-react'
import { showDate, type TimesheetProblem } from './timesheet'

/**
 * The problems above the grid, errors first. Each names the sheet, row,
 * column and date, value and a plain message; clicking one that points at
 * a row scrolls the grid to that cell and marks it.
 */
export function ImportProblems({
  problems,
  onPick,
}: {
  problems: TimesheetProblem[]
  onPick: (problem: TimesheetProblem) => void
}) {
  if (!problems.length) return null
  const sorted = [...problems].sort(
    (a, b) => +(a.level === 'warning') - +(b.level === 'warning'),
  )
  return (
    <section className="import-problems" aria-label="Problems in the file">
      <ul>
        {sorted.map((p, i) => {
          const where = [
            p.sheet && 'Sheet ' + p.sheet,
            p.row !== null && 'row ' + p.row,
            p.column && 'column ' + p.column,
            p.date && showDate(p.date),
            p.value && '“' + p.value + '”',
          ].filter(Boolean)
          const Icon = p.level === 'error' ? CircleAlert : TriangleAlert
          return (
            <li key={i} className={p.level}>
              <button
                type="button"
                disabled={p.row === null}
                onClick={() => onPick(p)}
                title={p.row === null ? undefined : 'Show this cell'}
              >
                <Icon />
                <span>
                  <strong>{p.level === 'error' ? 'Error' : 'Warning'}:</strong>{' '}
                  {p.message}
                  {where.length > 0 && <small>{where.join(' · ')}</small>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
