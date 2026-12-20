import { Dropdown } from '../components/Dropdown'
import { useState } from 'react'
import { type Roster, type Worker } from './team'
import { autofillOff, newSeed } from '../shared/formFields'

/** Department and team pickers; outside Edit they can also start a new one. */
export function Placement({
  roster,
  current,
  worker,
  mode,
}: {
  roster: Roster
  current: string
  worker?: Worker
  mode: 'Team' | 'Worker' | 'Edit'
}) {
  const [dept, setDept] = useState(current || roster.departments[0] || '')
  const options = roster.teams.filter((t) => t.department === dept)
  const [team, setTeam] = useState(worker?.team || options[0]?.name || '')
  const [seed] = useState(newSeed)
  return (
    <>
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
      {!dept && (
        <label>
          <span>New department name</span>
          <input type="hidden" name="newDepartment" value="yes" />
          <input {...autofillOff('Department', seed, 0)} required />
        </label>
      )}
      {mode !== 'Team' && options.length > 0 && (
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
      {(!team || mode === 'Team') && (
        <label>
          <span>New team name</span>
          <input type="hidden" name="newTeam" value="yes" />
          <input {...autofillOff('Team', seed, 5)} required />
        </label>
      )}
    </>
  )
}
