import type { useWorkerDrag } from './useWorkerDrag'

import { useState, type ReactNode } from 'react'
import { findTeam, headers, parseTeam, type Roster } from './team'
import type { EditTarget } from './RosterDialog'
import { Placement } from './Placement'
import { TeamDirectory } from './TeamDirectory'
import { RemovedPeople } from './RemovedPeople'
import { AllWorkers } from './AllWorkers'
import { useWorkerSelection } from './useWorkerSelection'
import { useTableState } from './peopleView'
import type { Notify } from '../shared/toasts'
import { readFields } from '../shared/formFields'

const tabs = ['Departments & teams', 'All workers', 'Removed people']

/**
 * People & teams: the team list, every worker (with "+ Add new worker"),
 * and removed people. All workers and Removed people keep their own filters.
 */

export function ManageTeam({
  roster,
  current,
  apply,
  edit,
  update,
  drag,
  controls,
  notify,
}: {
  notify: Notify
  drag: ReturnType<typeof useWorkerDrag>
  controls: ReactNode
  roster: Roster
  current: string
  apply: (batch: Roster, message: string) => boolean
  edit: (target: EditTarget) => void
  /** One team change (a move or removal of ticked people), waiting for Save to database. */
  update: (next: Roster, message: string) => boolean
}) {
  const names = roster.departments
  const registers = roster.workers.map((w) => w.workerId)
  const registerNos = roster.workers.map((w) => w.registerNo ?? '')
  const selection = useWorkerSelection(roster, update)
  const [tab, setTab] = useState('Departments & teams')
  const [problem, setError] = useState('')
  const [lastDepartment, setLastDepartment] = useState(current)
  const workersTable = useTableState()
  const removedTable = useTableState()

  const directory = tab === 'Departments & teams'
  function check(data: string[][]) {
    try {
      const parsed = parseTeam(data, names, registers, roster.teams, registerNos)
      return apply(
        parsed,
        parsed.workers.length
          ? 'Worker added.'
          : parsed.departments.length
            ? 'Department created.'
            : 'Team created.',
      )
    } catch (e) {
      const message = (e as Error).message
      setError(message.replace(/^Row 2 · /, ''))
    }
  }
  return (
    <>
      <div className="line team-tools">
        <div className="tabs">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={t === tab}
              onClick={() => {
                setTab(t)
                setError('')
                selection.clear()
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {controls}
      </div>
      {tab === 'Removed people' && (
        <RemovedPeople
          roster={roster}
          table={removedTable}
          restore={(workers, message) =>
            apply({ departments: [], teams: [], workers }, message)
          }
        />
      )}
      {tab === 'All workers' && (
        <AllWorkers
          roster={roster}
          selection={selection}
          edit={edit}
          table={workersTable}
          apply={apply}
          current={current}
          notify={notify}
        />
      )}
      {selection.dialog}
      <div
        hidden={tab === 'Removed people' || tab === 'All workers'}
        className={
          directory
            ? 'organization grid grid-cols-[minmax(210px,1fr)_minmax(0,1.7fr)] gap-[24px] max-[721px]:block'
            : ''
        }
      >
        <div>
          {
            <form
              key={tab}
              className={directory ? 'create-team' : undefined}
              onSubmit={(e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const get = readFields(e.currentTarget)
                const values = headers.map((h) => get(h))
                const [department, , , , , team] = values
                if (
                  form.has('newDepartment') &&
                  names.some(
                    (n) => n.toUpperCase() === department.toUpperCase(),
                  )
                )
                  return setError('This department already exists.')
                if (!team) return setError('Enter a team name.')
                if (
                  form.has('newTeam') &&
                  findTeam(roster.teams, department, team)
                )
                  return setError('This team already exists.')
                setError('')
                const added = check([headers, values])
                if (added) {
                  setLastDepartment(department)
                  requestAnimationFrame(() => {
                    const units = document.querySelectorAll<HTMLElement>(
                      '.directory [data-unit]',
                    )
                    Array.from(units)
                      .find(
                        (el) =>
                          el.dataset.unit ===
                          JSON.stringify([department, team]),
                      )
                      ?.scrollIntoView({ block: 'nearest' })
                  })
                  const input =
                    e.currentTarget.querySelector<HTMLInputElement>(
                      'input[name=Team]',
                    )
                  if (input) input.value = ''
                }
              }}
            >
              {directory && <strong>Add a team</strong>}
              <Placement
                key={directory ? JSON.stringify(names) : tab}
                roster={roster}
                current={
                  names.includes(lastDepartment) ? lastDepartment : current
                }
                mode={directory ? 'Team' : 'Worker'}
              />
              <button className="primary">
                {directory ? 'Add team' : 'Add worker'}
              </button>
            </form>
          }
          {problem && <p role="alert">{problem}</p>}
          {directory && (
            <p className="mt-[14px] text-[12px] text-muted">
              Choose <strong>+ New department</strong> to add a department and
              its first team.
            </p>
          )}
        </div>
        {directory && (
          <TeamDirectory
            roster={roster}
            edit={edit}
            drag={drag}
            selection={selection}
          />
        )}
      </div>
    </>
  )
}
