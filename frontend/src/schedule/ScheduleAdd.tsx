import { useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { Modal } from '../components/Modal'
import { AddWorkerDialog } from '../team/AddWorkerDialog'
import { Placement } from '../team/Placement'
import { readWorkerForm } from '../team/WorkerForm'
import {
  findTeam,
  headers,
  mergeRoster,
  parseTeam,
  type Roster,
  type Unit,
} from '../team/team'

export type AddTarget = {
  kind: 'menu' | 'Worker' | 'TeamHere' | 'Department'
  unit: Unit
}

export function ScheduleAdd({
  target,
  choose,
}: {
  target: AddTarget
  choose: (t: AddTarget | null) => void
}) {
  const { roster, team, saver } = useWorkspace()
  const [error, setError] = useState('')
  const { unit, kind } = target
  const close = () => choose(null)
  function apply(batch: Roster, message: string) {
    if (saver.saving) return false
    return team.updateRoster(
      mergeRoster(roster, batch, unit.department),
      message,
      message,
    )
  }
  if (kind === 'Worker')
    return (
      <AddWorkerDialog
        roster={roster}
        current={unit.department}
        initialTeam={unit.name}
        apply={apply}
        close={close}
      />
    )
  if (kind === 'menu')
    return (
      <Modal title={'Add to ' + unit.department} close={close}>
        <div className="grid gap-2">
          {(['Worker', 'TeamHere', 'Department'] as const).map((option, i) => (
            <button
              className="control"
              key={option}
              onClick={() => choose({ kind: option, unit })}
            >
              {['New worker', 'New team', 'New department'][i]}
            </button>
          ))}
        </div>
      </Modal>
    )
  const title = kind === 'Department' ? 'New department' : 'New team'
  function save(form: HTMLFormElement) {
    const { values } = readWorkerForm(form)
    const [department, , , , , name] = values
    if (!department || !name)
      return setError('Enter a department and team name.')
    if (
      kind === 'Department' &&
      roster.departments.some(
        (d) => d.toUpperCase() === department.toUpperCase(),
      )
    )
      return setError('This department already exists.')
    if (findTeam(roster.teams, department, name))
      return setError('This team already exists.')
    try {
      const batch = parseTeam(
        [headers, values],
        roster.departments,
        [],
        roster.teams,
      )
      if (apply(batch, title)) close()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <Modal title={title} close={close}>
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          save(e.currentTarget)
        }}
      >
        <Placement mode={kind} roster={roster} current={unit.department} />
        {error && <p role="alert">{error}</p>}
        <button disabled={saver.saving} className="primary">
          Add
        </button>
      </form>
    </Modal>
  )
}
