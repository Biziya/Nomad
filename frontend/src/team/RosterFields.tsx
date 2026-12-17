import { useState } from 'react'
import { rosterKinds, type Worker } from './team'

/** Roster (14/14, 5/4 or none) and cycle start, in the Edit worker form. */
export function RosterFields({ worker }: { worker: Worker }) {
  const [kind, setKind] = useState(worker.roster ?? '')
  return (
    <div className="roster-fields">
      <label>
        <span>Roster</span>
        <select
          name="Roster"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">None</option>
          {Object.entries(rosterKinds).map(([name, k]) => (
            <option key={name} value={name}>
              {name} ({k.site}/{k.rest} days)
            </option>
          ))}
        </select>
      </label>
      {kind && (
        <label>
          <span>Cycle start (first site day)</span>
          <input
            type="date"
            name="Cycle start"
            required
            defaultValue={worker.cycleStart ?? ''}
          />
        </label>
      )}
    </div>
  )
}

/** Review lines for the roster fields; unchanged ones are filtered out later. */
export const rosterFieldChanges = (before: Worker, after: Worker) => [
  { label: 'Roster', before: before.roster || '', after: after.roster || '' },
  {
    label: 'Cycle start',
    before: before.cycleStart || '',
    after: after.cycleStart || '',
  },
]
