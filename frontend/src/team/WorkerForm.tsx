import { headers, type Roster, type Worker } from './team'
import { Placement } from './Placement'
import { WorkerFields } from './WorkerFields'
import { readFields } from '../shared/formFields'
import { RosterFields } from './RosterFields'

/**
 * The one worker form, for Add new worker and Edit worker: Department, Team,
 * Surname*, Given name*, Worker ID, Register No, Work phone, Job title and
 * Roster. Put it inside a <form autoComplete="off">; readWorkerForm reads it.
 */
export function WorkerForm({
  roster,
  worker,
  current,
  initialTeam,
}: {
  roster: Roster
  /** The person being edited; none when adding. */
  worker?: Worker
  /** The department to start in when adding. */
  current: string
  initialTeam?: string
}) {
  return (
    <>
      <div className="worker-placement">
        <Placement
          initialTeam={initialTeam}
          mode={worker ? 'Edit' : 'Worker'}
          roster={roster}
          current={worker?.department ?? current}
          worker={worker}
        />
      </div>
      <div className="worker-details">
        <WorkerFields worker={worker} />
      </div>
      <RosterFields worker={worker} />
    </>
  )
}

/**
 * The form's values: the team headers' values in order (as updateWorker and
 * parseTeam read them), the roster and its cycle start, and whether a new
 * department or team was asked for.
 */
export function readWorkerForm(form: HTMLFormElement) {
  const get = readFields(form)
  const data = new FormData(form)
  return {
    values: headers.map((h) => get(h)),
    roster: get('Roster'),
    cycleStart: get('Cycle start'),
    newDepartment: data.has('newDepartment'),
    newTeam: data.has('newTeam'),
  }
}
