import { Pencil, Trash2, GripVertical } from 'lucide-react'
import type { useWorkerDrag } from './useWorkerDrag'
import type { EditTarget } from './RosterDialog'
import { displayName, type Roster } from './team'
import type { useWorkerSelection } from './useWorkerSelection'

/**
 * Departments, teams and workers with rename, delete and drag targets. Each
 * worker has a checkbox, each team a box that ticks everyone in it; the bar
 * above the list moves or removes the ticked people.
 */
export function TeamDirectory({
  roster,
  edit,
  drag,
  selection,
}: {
  roster: Roster
  edit: (target: EditTarget) => void
  drag: ReturnType<typeof useWorkerDrag>
  selection: ReturnType<typeof useWorkerSelection>
}) {
  const { ticked, set } = selection
  const names = roster.departments
  return (
    <div className="directory max-h-[62vh] overflow-auto border-0 border-l border-solid border-line pr-[10px] pl-[22px] max-[721px]:max-h-none max-[721px]:border-0 max-[721px]:p-0">
      {selection.bar}
      <p>
        Open a team to tick workers, or drag one to another team. Only empty
        teams and departments can be deleted.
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
              const ids = members.map((w) => w.id)
              const all = count > 0 && ids.every((id) => ticked.has(id))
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
                    <input
                      type="checkbox"
                      className="team-tick"
                      aria-label={'Select everyone in ' + unit.name}
                      title="Select all"
                      checked={all}
                      disabled={!count}
                      onChange={(e) => set(ids, e.target.checked)}
                    />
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
                    <div
                      key={w.id}
                      className={'worker-row' + (ticked.has(w.id) ? ' ticked' : '')}
                    >
                      <input
                        type="checkbox"
                        aria-label={'Select ' + displayName(w)}
                        checked={ticked.has(w.id)}
                        onChange={(e) => set([w.id], e.target.checked)}
                      />
                      <button
                        className="worker-button"
                        {...drag.source(w)}
                        onClick={() => edit({ kind: 'worker', worker: w })}
                      >
                        <GripVertical className="w-[15px] flex-none text-muted" />
                        <span className="worker-name">{displayName(w)}</span>
                        <small className="worker-title">{w.jobTitle || '—'}</small>
                        <small className="worker-phone">{w.phone || '—'}</small>
                      </button>
                    </div>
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
