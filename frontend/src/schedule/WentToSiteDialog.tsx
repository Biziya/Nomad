import { useMemo } from 'react'
import { PlaneLanding } from 'lucide-react'
import { Modal } from '../components/Modal'
import { MonthPreview } from '../components/MonthPreview'
import type { Entry } from '../data'
import { displayName, rosterSteps, type Roster } from '../team/team'
import { dateOf } from './calendar'
import type { Changes, Employee } from './range'
import { cycleLength, rosterCells, tripShift } from './rotation'

const label = (year: number, day: number) =>
  new Date(Date.UTC(year, 0, 1 + day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

/**
 * Went to site on this day: the person's rotation restarts on the chosen
 * day. Their days from then to the end of the year are filled again, and
 * their cycle start becomes that day; earlier days stay as they are.
 */
export function WentToSiteDialog({
  roster,
  daysOf,
  length,
  cells,
  year,
  lookup,
  pick,
  apply,
  close,
}: {
  roster: Roster
  daysOf: (id: string) => string[] | undefined
  length: number
  cells: Changes
  year: number
  lookup: Record<string, Entry>
  /** The chosen person and day, or null when the selection isn't one person. */
  pick: { id: string; day: number } | null
  apply: (
    next: Changes,
    affected: Employee[],
    message: string,
    team: Roster,
  ) => boolean
  close: () => void
}) {
  const worker = roster.workers.find((w) => w.id === pick?.id)
  const steps = rosterSteps(worker?.roster)
  const plan = useMemo(() => {
    if (!pick || !worker || !steps || !worker.cycleStart) return null
    const person = {
      id: worker.id,
      name: displayName(worker),
      days: daysOf(worker.id) ?? Array<string>(length).fill(''),
    }
    const cycleStart = dateOf(year, pick.day)
    const shift = tripShift(
      cycleLength(steps),
      worker.cycleStart,
      year,
      pick.day,
    )
    const result = rosterCells({
      people: [{ person, steps, cycleStart }],
      cells,
      year,
      start: pick.day,
      end: length - 1,
      overwrite: true,
    })
    return { person, cycleStart, shift, result }
  }, [pick, worker, steps, daysOf, length, year, cells])

  const name = worker ? displayName(worker) : ''
  const problem = !pick
    ? 'Select one day of one person: the day they went to site.'
    : !steps || !worker?.cycleStart
      ? name +
        ' has no roster. Set Roster and Cycle start in Edit worker first.'
      : ''
  const when = plan && label(year, pick!.day)
  const { by = 0, planned = 0 } = plan?.shift ?? {}
  const summary = !plan
    ? ''
    : by === 0
      ? name + ' went on the planned day, ' + when + '.'
      : name +
        ' went ' +
        Math.abs(by) +
        (Math.abs(by) === 1 ? ' day ' : ' days ') +
        (by < 0 ? 'early' : 'late') +
        ' (planned ' +
        label(year, planned) +
        ').'

  return (
    <Modal icon={PlaneLanding} title="Went to site on this day" close={close}>
      {problem ? (
        <p role="alert" className="mt-3">
          {problem}
        </p>
      ) : (
        plan && (
          <>
            <p className="mt-3 text-[13px]">
              <strong>{summary}</strong>{' '}
              {plan.result.changed
                ? 'From ' +
                  when +
                  ' their ' +
                  worker!.roster +
                  ' rotation restarts, so ' +
                  plan.result.changed +
                  (plan.result.changed === 1 ? ' day' : ' days') +
                  ' up to 31 Dec change and their cycle start becomes ' +
                  plan.cycleStart +
                  '. Days before ' +
                  when +
                  ' stay as they are.'
                : 'Their schedule already follows this, so nothing changes.'}
            </p>
            {plan.result.changed > 0 && (
              <MonthPreview
                people={[plan.person]}
                before={cells}
                after={plan.result.next}
                year={year}
                lookup={lookup}
              />
            )}
          </>
        )
      )}
      <div className="review-buttons mt-[18px] flex flex-wrap justify-end gap-[9px]">
        <button type="button" className="control" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!plan || (!plan.result.changed && by === 0)}
          onClick={() => {
            if (!plan || !worker) return
            const team = {
              ...roster,
              workers: roster.workers.map((w) =>
                w.id === worker.id ? { ...w, cycleStart: plan.cycleStart } : w,
              ),
            }
            if (
              apply(
                plan.result.next,
                [plan.person],
                summary + ' Rotation restarted from ' + when + '.',
                team,
              )
            )
              close()
          }}
        >
          Restart rotation from {when ?? 'this day'}
        </button>
      </div>
    </Modal>
  )
}
