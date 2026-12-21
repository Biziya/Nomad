import { useState } from 'react'
import { Dropdown } from '../components/Dropdown'
import { rosterKinds, type Worker } from './team'

/** Roster (14/14, 5/4 or none) and cycle start, in the Add and Edit worker form. */
export function RosterFields({ worker }: { worker?: Worker }) {
  const [kind, setKind] = useState(worker?.roster ?? '')
  return (
    <div className="roster-fields">
      <label>
        <span>Roster</span>
        <Dropdown
          name="Roster"
          value={kind}
          options={[
            { value: '', label: 'None', text: 'None' },
            ...Object.entries(rosterKinds).map(([name, k]) => ({
              value: name,
              label: name + ' (' + k.site + '/' + k.rest + ' days)',
            })),
          ]}
          onChange={setKind}
        />
      </label>
      {kind && (
        <label>
          <span>Cycle start (first site day)</span>
          <input
            type="date"
            autoComplete="off"
            name="Cycle start"
            required
            defaultValue={worker?.cycleStart ?? ''}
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
