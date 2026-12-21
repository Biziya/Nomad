import { Dropdown } from '../components/Dropdown'
import { useState } from 'react'
import { type Roster, type Worker } from './team'
import { autofillOff, newSeed } from '../shared/formFields'

/** Department and team pickers; outside Edit they can also start a new one. */
export function Placement({
  roster,
  current,
  initialTeam,
  worker,
  mode,
}: {
  roster: Roster
  current: string
  initialTeam?: string
  worker?: Worker
  mode: 'Team' | 'Worker' | 'Edit' | 'Department' | 'TeamHere'
}) {
  const [dept, setDept] = useState(
    mode === 'Department' ? '' : current || roster.departments[0] || '',
  )
  const options = roster.teams.filter((t) => t.department === dept)
  const [team, setTeam] = useState(
    worker?.team || initialTeam || options[0]?.name || '',
  )
  const [seed] = useState(newSeed)
  return (
    <>
      {mode !== 'Department' && mode !== 'TeamHere' ? (
        <label>
          <span>Department</span>
          <Dropdown
            name={dept ? 'Department' : undefined}
            value={dept}
            options={[
              ...roster.departments.map((d) => ({ value: d })),
              ...(mode !== 'Edit'
                ? [{ value: '', label: '+ New department', text: '+' }]
                : []),
            ]}
            onChange={(d) => {
              setDept(d)
              setTeam(roster.teams.find((t) => t.department === d)?.name || '')
            }}
          />
        </label>
      ) : (
        dept && <input type="hidden" name="Department" value={dept} />
      )}
      {!dept && (
        <label>
          <span>
            {mode === 'Department' ? 'Department name' : 'New department name'}
          </span>
          <input type="hidden" name="newDepartment" value="yes" />
          <input
            {...autofillOff('Department', seed, 0)}
            data-autofocus={mode === 'Department' || undefined}
            required
          />
        </label>
      )}
      {mode !== 'Team' && mode !== 'TeamHere' && options.length > 0 && (
        <label>
          <span>Team</span>
          <Dropdown
            name={team ? 'Team' : undefined}
            value={team}
            options={[
              ...options.map((t) => ({ value: t.name })),
              { value: '', label: '+ New team', text: '+' },
            ]}
            onChange={setTeam}
          />
        </label>
      )}
      {(!team || mode === 'Team' || mode === 'TeamHere') && (
        <label>
          <span>
            {mode === 'Department'
              ? 'First team name'
              : mode === 'TeamHere'
                ? 'Team name'
                : 'New team name'}
          </span>
          <input type="hidden" name="newTeam" value="yes" />
          <input
            {...autofillOff('Team', seed, 5)}
            data-autofocus={mode === 'TeamHere' || undefined}
            required
          />
        </label>
      )}
    </>
  )
}
