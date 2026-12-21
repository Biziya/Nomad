import { Building2, Users, UserPlus, ChevronRight, Plus } from 'lucide-react'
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
  const { roster, team, saver, columnFilters } = useWorkspace()
  const [error, setError] = useState('')
  const { unit, kind } = target
  const close = () => choose(null)
  function apply(batch: Roster, message: string) {
    if (saver.saving) return false
    const added = team.updateRoster(
      mergeRoster(roster, batch, unit.department),
      message,
      message,
    )
    // A new team or department has no workers to match an active filter.
    if (added && columnFilters.active) columnFilters.clear()
    return added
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
  if (kind === 'menu') {
    const options = [
      {
        kind: 'Worker',
        title: 'New worker',
        icon: UserPlus,
        detail: unit.department + ' / ' + unit.name,
      },
      {
        kind: 'TeamHere',
        title: 'New team',
        icon: Users,
        detail: 'Add a team to ' + unit.department,
      },
      {
        kind: 'Department',
        title: 'New department',
        icon: Building2,
        detail:
          'Create a department and its first team below ' + unit.department,
      },
    ] as const
    return (
      <Modal icon={Plus} title="Add to schedule" close={close}>
        <div className="grid gap-2">
          {options.map(({ kind: option, title, icon: Icon, detail }) => (
            <button
              type="button"
              key={option}
              onClick={() => choose({ kind: option, unit })}
              className="group flex w-full items-center justify-start gap-3 rounded-xl border border-solid border-line bg-white p-3 text-left transition-colors hover:border-primary-line hover:bg-primary-soft focus-visible:outline-primary"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary group-hover:bg-white">
                <Icon />
              </span>
              <span className="grid min-w-0 gap-1">
                <strong className="text-[14px] font-semibold text-ink">
                  {title}
                </strong>
                <span className="text-[12px] leading-4 text-muted wrap-anywhere">
                  {detail}
                </span>
              </span>
              <ChevronRight className="ml-auto size-4 text-subtle group-hover:text-primary" />
            </button>
          ))}
        </div>
      </Modal>
    )
  }
  const creatingDepartment = kind === 'Department'
  const title = creatingDepartment ? 'New department' : 'New team'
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
    <Modal
      key={kind}
      icon={creatingDepartment ? Building2 : Users}
      title={title}
      close={close}
    >
      <div className="mb-4 rounded-lg bg-panel px-3 py-2.5 text-[13px] text-muted wrap-anywhere">
        {creatingDepartment ? 'Insert below ' : 'Department · '}
        <strong className="font-semibold text-ink">{unit.department}</strong>
      </div>
      <form
        className="add-group"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          save(e.currentTarget)
        }}
      >
        <Placement mode={kind} roster={roster} current={unit.department} />
        {error && <p role="alert">{error}</p>}
        <div className="add-actions">
          <button type="button" className="control" onClick={close}>
            Cancel
          </button>
          <button disabled={saver.saving} className="primary">
            {creatingDepartment ? 'Add department' : 'Add team'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
