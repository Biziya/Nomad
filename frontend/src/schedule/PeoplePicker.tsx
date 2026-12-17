import { displayName, type Roster } from '../team/team'

/** Tick people one by one, or a whole team at once. */
export function PeoplePicker({
  roster,
  chosen,
  choose,
}: {
  roster: Roster
  chosen: Set<string>
  choose: (next: Set<string>) => void
}) {
  function toggle(ids: string[], on: boolean) {
    const next = new Set(chosen)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    choose(next)
  }
  return (
    <fieldset className="people-picker">
      <legend>
        People <span className="text-muted">· {chosen.size} chosen</span>
      </legend>
      <div className="people-list">
        {roster.teams.map((unit) => {
          const people = roster.workers.filter(
            (w) => w.department === unit.department && w.team === unit.name,
          )
          if (!people.length) return null
          const ids = people.map((w) => w.id)
          const all = ids.every((id) => chosen.has(id))
          return (
            <div key={unit.department + '/' + unit.name}>
              <label className="team-pick">
                <input
                  type="checkbox"
                  checked={all}
                  ref={(box) => {
                    if (box)
                      box.indeterminate =
                        !all && ids.some((id) => chosen.has(id))
                  }}
                  onChange={(e) => toggle(ids, e.target.checked)}
                />
                {unit.department} · {unit.name}
              </label>
              {people.map((w) => (
                <label key={w.id} className="person-pick">
                  <input
                    type="checkbox"
                    checked={chosen.has(w.id)}
                    onChange={(e) => toggle([w.id], e.target.checked)}
                  />
                  {displayName(w)}
                </label>
              ))}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
