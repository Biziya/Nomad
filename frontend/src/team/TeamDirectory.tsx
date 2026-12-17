import { Pencil, Trash2, GripVertical } from 'lucide-react'
import type { useWorkerDrag } from './useWorkerDrag'
import type { EditTarget } from './RosterEditor'
import { displayName, type Roster } from './team'

// Deleting teams and departments from the database arrives in phase 4.
const deleting = false

/** Departments, teams and workers with rename, delete and drag targets. */
export function TeamDirectory({
  roster,
  edit,
  drag,
}: {
  roster: Roster
  edit: (target: EditTarget) => void
  drag: ReturnType<typeof useWorkerDrag>
}) {
  const names = roster.departments
  return (
    <div className="directory max-h-[62vh] overflow-auto border-0 border-l border-solid border-line pr-[10px] pl-[22px] max-[721px]:max-h-none max-[721px]:border-0 max-[721px]:p-0">
      <p>
        Open a team, then drag a worker to another team.
        {deleting && ' Only empty teams and departments can be deleted.'}
      </p>
      {!names.length && <p>No departments yet.</p>}
      {names.map((name) => {
        const units = roster.teams.filter((t) => t.department === name)
        return (
          <div
            className="border-0 border-t border-solid border-line py-[10px]"
            key={name}
          >
            <div className="directory-row">
              <strong>{name}</strong>
              <button
                aria-label={'Rename department ' + name}
                onClick={() => edit({ kind: 'department', name })}
              >
                <Pencil />
              </button>
              <button
                hidden={!deleting}
                disabled={units.length > 0}
                title={
                  units.length ? 'Remove teams first' : 'Delete department'
                }
                aria-label={'Delete department ' + name}
                onClick={() => edit({ kind: 'delete', name })}
              >
                <Trash2 />
              </button>
            </div>
            {!units.length && <small>No teams</small>}
            {units.map((unit) => {
              const members = roster.workers.filter(
                (w) => w.department === name && w.team === unit.name,
              )
              const count = members.length
              return (
                <details
                  key={unit.name}
                  className="unit-details"
                  data-unit={JSON.stringify([name, unit.name])}
                >
                  <summary
                    className="directory-row unit"
                    {...drag.destination(unit)}
                  >
                    <span>{unit.name}</span>
                    <small>
                      {count} {count === 1 ? 'worker' : 'workers'}
                    </small>
                    <button
                      aria-label={'Rename team ' + unit.name + ' in ' + name}
                      onClick={() => edit({ kind: 'team', unit })}
                    >
                      <Pencil />
                    </button>
                    <button
                      hidden={!deleting}
                      disabled={!!count}
                      title={count ? 'Move workers first' : 'Delete team'}
                      aria-label={'Delete team ' + unit.name + ' in ' + name}
                      onClick={() =>
                        edit({ kind: 'delete', name, team: unit.name })
                      }
                    >
                      <Trash2 />
                    </button>
                  </summary>
                  {members.map((w) => (
                    <button
                      key={w.id}
                      className="w-full cursor-grab justify-start py-[8px] pr-[12px] pl-[26px] text-left wrap-anywhere hover:bg-[#eff8f5]"
                      {...drag.source(w)}
                      onClick={() => edit({ kind: 'worker', worker: w })}
                    >
                      <GripVertical className="w-[15px] text-muted" />
                      {displayName(w)}
                      <small className="ml-auto">{w.register}</small>
                    </button>
                  ))}
                  {!count && (
                    <small className="block px-[26px] py-[7px]">
                      Drop workers on the team name.
                    </small>
                  )}
                </details>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
