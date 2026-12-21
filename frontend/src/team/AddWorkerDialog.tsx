import { useEffect, useRef, useState } from 'react'
import { UserPlus } from 'lucide-react'
import { Modal } from '../components/Modal'
import {
  findTeam,
  headers,
  parseTeam,
  withRoster,
  type Roster,
  type Worker,
} from './team'
import { readWorkerForm, WorkerForm } from './WorkerForm'

/**
 * "+ Add new worker" on All workers: the worker form in a pop-up. Saving
 * adds the person as one undo step (waiting for Save to database) and
 * hands them back. Closing with something typed asks first.
 */
export function AddWorkerDialog({
  roster,
  current,
  initialTeam,
  apply,
  close,
}: {
  roster: Roster
  current: string
  initialTeam?: string
  /** Adds the new department / team / worker; false if it didn't. */
  apply: (batch: Roster, message: string) => boolean
  /** Closes the pop-up, with the new worker after a save. */
  close: (added?: Worker) => void
}) {
  const form = useRef<HTMLFormElement>(null)
  const start = useRef('')
  const [problem, setProblem] = useState('')
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (form.current) start.current = snapshot(form.current)
  }, [])

  function leave() {
    if (asking) return close()
    if (form.current && snapshot(form.current) !== start.current)
      setAsking(true)
    else close()
  }

  function save(target: HTMLFormElement) {
    const {
      values,
      roster: kind,
      cycleStart,
      newDepartment,
      newTeam,
    } = readWorkerForm(target)
    const [department, surname, givenName, , , team] = values
    const names = roster.departments
    if (
      newDepartment &&
      names.some((n) => n.toUpperCase() === department.toUpperCase())
    )
      return setProblem('This department already exists.')
    if (!team) return setProblem('Enter a team name.')
    if (newTeam && findTeam(roster.teams, department, team))
      return setProblem('This team already exists.')
    if (!surname || !givenName)
      return setProblem('Enter a surname and given name.')
    try {
      const batch = parseTeam(
        [headers, values],
        names,
        roster.workers.map((w) => w.workerId),
        roster.teams,
        roster.workers.map((w) => w.registerNo ?? ''),
      )
      const worker = batch.workers[0]
      const { updated, next } = withRoster(
        { updated: worker, next: batch },
        kind,
        cycleStart,
      )
      if (apply(next, 'Worker added.')) close(updated)
    } catch (e) {
      setProblem((e as Error).message.replace(/^Row 2 · /, ''))
    }
  }

  return (
    <Modal icon={UserPlus} title="Add new worker" close={leave}>
      <form
        ref={form}
        hidden={asking}
        autoComplete="off"
        className="add-worker"
        onSubmit={(e) => {
          e.preventDefault()
          setProblem('')
          save(e.currentTarget)
        }}
      >
        <WorkerForm
          initialTeam={initialTeam}
          roster={roster}
          current={current}
        />
        {problem && <p role="alert">{problem}</p>}
        <div className="add-actions">
          <button type="button" className="control" onClick={leave}>
            Cancel
          </button>
          <button className="primary">Add worker</button>
        </div>
      </form>
      {asking && (
        <div
          role="alertdialog"
          aria-label="Discard new worker?"
          className="grid gap-[14px]"
        >
          <p>Discard new worker? What you typed will be lost.</p>
          <div className="line justify-end">
            <button
              type="button"
              className="control"
              data-autofocus
              onClick={() => setAsking(false)}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="primary danger"
              onClick={() => close()}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

/** Everything typed or picked in the form, to tell if anything changed. */
const snapshot = (form: HTMLFormElement) =>
  JSON.stringify([...new FormData(form).entries()])
