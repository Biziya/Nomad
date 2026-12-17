import { useMemo, useState } from 'react'
import { CalendarSync } from 'lucide-react'
import { Modal } from '../components/Modal'
import { MonthPreview } from '../components/MonthPreview'
import type { Entry } from '../data'
import { displayName, rosterSteps, type Roster } from '../team/team'
import { dateOf, indexOf } from './calendar'
import { PeoplePicker } from './PeoplePicker'
import type { Changes, Employee } from './range'
import { rosterCells } from './rotation'

/**
 * Fill from rosters: everyone chosen follows their own roster (14/14 or
 * 5/4) from their own cycle start, between two days of the year. The
 * preview shows the result; Apply makes it unsaved changes (one undo step).
 */
export function RosterFillDialog({
  roster,
  daysOf,
  length,
  cells,
  year,
  lookup,
  initial,
  apply,
  close,
}: {
  roster: Roster
  daysOf: (id: string) => string[] | undefined
  length: number
  cells: Changes
  year: number
  lookup: Record<string, Entry>
  /** People and first day from the grid's selection, if any. */
  initial: { ids: string[]; start: number }
  apply: (next: Changes, affected: Employee[], message: string) => boolean
  close: () => void
}) {
  // Only people with a roster and a cycle start can be filled.
  const onRoster = useMemo(
    () => ({
      ...roster,
      workers: roster.workers.filter(
        (w) => rosterSteps(w.roster) && w.cycleStart,
      ),
    }),
    [roster],
  )
  const [chosen, choose] = useState(() => {
    const ids = onRoster.workers.map((w) => w.id)
    const picked = ids.filter((id) => initial.ids.includes(id))
    return new Set(picked.length ? picked : ids)
  })
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(length - 1)
  const [overwrite, setOverwrite] = useState(false)

  const people = useMemo(
    () =>
      onRoster.workers
        .filter((w) => chosen.has(w.id))
        .map((w) => ({
          person: {
            id: w.id,
            name: displayName(w) + ' · ' + w.roster,
            days: daysOf(w.id) ?? Array<string>(length).fill(''),
          },
          steps: rosterSteps(w.roster) ?? [],
          cycleStart: w.cycleStart ?? '',
        })),
    [onRoster, chosen, daysOf, length],
  )
  const problem = !onRoster.workers.length
    ? 'Nobody has a roster yet. Set one in Edit worker: Roster and Cycle start.'
    : !people.length
      ? 'Choose at least one person.'
      : start > end
        ? 'The end day is before the start day.'
        : ''
  const result = useMemo(
    () =>
      problem
        ? null
        : rosterCells({ people, cells, year, start, end, overwrite }),
    [problem, people, cells, year, start, end, overwrite],
  )
  const date = (value: number, set: (day: number) => void) => (
    <input
      type="date"
      value={dateOf(year, value)}
      min={dateOf(year, 0)}
      max={dateOf(year, length - 1)}
      onChange={(e) => {
        const day = indexOf(year, e.target.value)
        if (day !== null) set(day)
      }}
    />
  )

  return (
    <Modal icon={CalendarSync} title="Fill from rosters" close={close}>
      <div className="rotation">
        <div className="rotation-settings">
          <p className="m-0">
            Each person follows their own roster from their cycle start: 14/14
            is 14 days S then 14 days R; 5/4 is 35 days S then 28 days R.
          </p>
          <div className="dates">
            <label>
              <span>From</span>
              {date(start, setStart)}
            </label>
            <label>
              <span>To</span>
              {date(end, setEnd)}
            </label>
          </div>
          <div className="modes" role="radiogroup" aria-label="Filled days">
            <label>
              <input
                type="radio"
                checked={!overwrite}
                onChange={() => setOverwrite(false)}
              />
              Only fill empty days
            </label>
            <label>
              <input
                type="radio"
                checked={overwrite}
                onChange={() => setOverwrite(true)}
              />
              Overwrite days that have a code
            </label>
          </div>
        </div>
        <PeoplePicker roster={onRoster} chosen={chosen} choose={choose} />
      </div>
      {problem ? (
        <p role="alert" className="mt-[14px]">
          {problem}
        </p>
      ) : (
        result && (
          <MonthPreview
            people={people.map((p) => p.person)}
            before={cells}
            after={result.next}
            year={year}
            lookup={lookup}
          />
        )
      )}
      <div className="review-buttons mt-[18px] flex flex-wrap justify-end gap-[9px]">
        <button type="button" className="control" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!result?.changed}
          onClick={() => {
            if (!result) return
            const message =
              result.changed +
              (result.changed === 1 ? ' day' : ' days') +
              ' filled from rosters for ' +
              people.length +
              (people.length === 1 ? ' person.' : ' people.')
            if (
              apply(
                result.next,
                people.map((p) => p.person),
                message,
              )
            )
              close()
          }}
        >
          {result?.changed
            ? 'Apply to ' + result.changed + ' days'
            : 'Nothing to apply'}
        </button>
      </div>
    </Modal>
  )
}
