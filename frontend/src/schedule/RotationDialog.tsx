import { useMemo, useState } from 'react'
import { Plus, Repeat, X } from 'lucide-react'
import { Modal } from '../components/Modal'
import { MonthPreview } from '../components/MonthPreview'
import type { Entry } from '../data'
import { displayName, type Roster } from '../team/team'
import { dateOf, indexOf } from './calendar'
import { PeoplePicker } from './PeoplePicker'
import type { Changes, Employee } from './range'
import {
  checkSteps,
  cycleLength,
  presets,
  rotationCells,
  type Step,
} from './rotation'

/**
 * Fill rotation: repeat a pattern of codes (e.g. 14 days S, 14 days R) for
 * the chosen people from a start day to an end day. The preview shows the
 * result; Apply turns it into unsaved changes (one undo step).
 */
export function RotationDialog({
  roster,
  daysOf,
  length,
  cells,
  year,
  entries,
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
  entries: Entry[]
  lookup: Record<string, Entry>
  /** People and start day taken from the grid's selection, if any. */
  initial: { ids: string[]; start: number }
  apply: (next: Changes, affected: Employee[], message: string) => boolean
  close: () => void
}) {
  const [chosen, choose] = useState(() => new Set(initial.ids))
  const [steps, setSteps] = useState<Step[]>(presets[0].steps)
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(length - 1)
  const [from, setFrom] = useState(1)
  const [overwrite, setOverwrite] = useState(false)
  const codes = entries.map((e) => e.code)

  const people = useMemo(
    () =>
      roster.workers
        .filter((w) => chosen.has(w.id))
        .map((w) => ({
          id: w.id,
          name: displayName(w),
          days: daysOf(w.id) ?? Array<string>(length).fill(''),
        })),
    [roster, chosen, daysOf, length],
  )
  const cycle = cycleLength(steps)
  const problem =
    checkSteps(steps, codes) ||
    (!people.length ? 'Choose at least one person.' : '') ||
    (start > end ? 'The end day is before the start day.' : '') ||
    (from < 1 || from > cycle || !Number.isInteger(from)
      ? 'Start on a cycle day from 1 to ' + cycle + '.'
      : '')
  const result = useMemo(
    () =>
      problem
        ? null
        : rotationCells({
            people,
            cells,
            steps,
            start,
            end,
            from: from - 1,
            overwrite,
          }),
    [problem, people, cells, steps, start, end, from, overwrite],
  )
  const edit = (i: number, step: Partial<Step>) =>
    setSteps(steps.map((s, j) => (j === i ? { ...s, ...step } : s)))

  return (
    <Modal icon={Repeat} title="Fill rotation" close={close}>
      <div className="rotation">
        <div className="rotation-settings">
          <div className="presets" role="group" aria-label="Ready-made">
            {presets.map((p) => (
              <button
                key={p.name}
                type="button"
                className="control"
                onClick={() => setSteps(p.steps)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <ol className="steps" aria-label="Pattern">
            {steps.map((s, i) => (
              <li key={i}>
                <select
                  aria-label={'Step ' + (i + 1) + ' code'}
                  value={s.code}
                  onChange={(e) => edit(i, { code: e.target.value })}
                >
                  <option value="">Code…</option>
                  {codes.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={366}
                  aria-label={'Step ' + (i + 1) + ' days'}
                  value={s.days}
                  onChange={(e) => edit(i, { days: +e.target.value })}
                />
                <span>days</span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={'Remove step ' + (i + 1)}
                  onClick={() => setSteps(steps.filter((_, j) => j !== i))}
                >
                  <X />
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="action-button"
            onClick={() => setSteps([...steps, { code: '', days: 1 }])}
          >
            <Plus /> Add step
          </button>
          <div className="dates">
            <label>
              <span>From</span>
              <input
                type="date"
                value={dateOf(year, start)}
                min={dateOf(year, 0)}
                max={dateOf(year, length - 1)}
                onChange={(e) => {
                  const day = indexOf(year, e.target.value)
                  if (day !== null) setStart(day)
                }}
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                value={dateOf(year, end)}
                min={dateOf(year, 0)}
                max={dateOf(year, length - 1)}
                onChange={(e) => {
                  const day = indexOf(year, e.target.value)
                  if (day !== null) setEnd(day)
                }}
              />
            </label>
            <label>
              <span>Start on cycle day</span>
              <input
                type="number"
                min={1}
                max={cycle || 1}
                value={from}
                onChange={(e) => setFrom(+e.target.value)}
              />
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
        <PeoplePicker roster={roster} chosen={chosen} choose={choose} />
      </div>
      {problem ? (
        <p role="alert" className="mt-[14px]">
          {problem}
        </p>
      ) : (
        result && (
          <MonthPreview
            people={people}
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
              ' filled for ' +
              people.length +
              (people.length === 1 ? ' person.' : ' people.')
            if (apply(result.next, people, message)) close()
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
