import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { api, type RemovedPerson } from '../shared/api'
import type { Roster, Unit } from './team'

const unitKey = (u: Unit) => u.department + ' / ' + u.name

/**
 * People removed in earlier saves. Restore puts one back in a team as an
 * unsaved change; their past schedule comes back with them once saved.
 */
export function RemovedPeople({
  roster,
  restore,
}: {
  roster: Roster
  restore: (person: RemovedPerson, unit: Unit) => void
}) {
  const [people, setPeople] = useState<RemovedPerson[] | null>(null)
  const [problem, setProblem] = useState('')
  const [chosen, choose] = useState<Record<number, string>>({})
  useEffect(() => {
    api.removed().then(setPeople, (e: Error) => setProblem(e.message))
  }, [])

  if (problem) return <p role="alert">{problem}</p>
  if (!people) return <p>Loading removed people…</p>
  const back = new Set(roster.workers.map((w) => w.id))
  const shown = people.filter((p) => !back.has(String(p.id)))
  if (!shown.length) return <p>No one has been removed.</p>
  const teams = new Map(roster.teams.map((t) => [unitKey(t), t]))
  return (
    <ul className="removed-people">
      {shown.map((p) => {
        const old = unitKey({ department: p.department, name: p.team })
        const value = chosen[p.id] ?? (teams.has(old) ? old : '')
        return (
          <li key={p.id}>
            <span>
              <strong>
                {p.surname} {p.givenName}
              </strong>
              <small>
                {p.registerNo} · was in {old}
                {p.teamActive ? '' : ' (team removed)'}
              </small>
            </span>
            <select
              aria-label={'Team for ' + p.surname + ' ' + p.givenName}
              value={value}
              onChange={(e) => choose({ ...chosen, [p.id]: e.target.value })}
            >
              <option value="">Choose a team</option>
              {[...teams.keys()].map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
            <button
              type="button"
              className="control"
              disabled={!value}
              onClick={() => restore(p, teams.get(value)!)}
            >
              <RotateCcw /> Restore
            </button>
          </li>
        )
      })}
    </ul>
  )
}
