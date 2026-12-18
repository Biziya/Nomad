import { useState } from 'react'
import { useWorkspace } from '../app/workspace'
import { ScheduleImport } from '../team/ScheduleImport'
import { StaffImport } from '../team/StaffImport'

type Kind = 'schedule' | 'staff'

/** Import (managers): a month of the schedule, or the staff list, from Excel. */
export function ImportPage() {
  const w = useWorkspace()
  const [kind, setKind] = useState<Kind>('schedule')
  return (
    <div className="import-page">
      <div className="line team-tools">
        <div className="tabs" role="radiogroup" aria-label="What to import">
          {(['schedule', 'staff'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {k === 'schedule' ? 'Schedule' : 'Staff list'}
            </button>
          ))}
        </div>
        {w.controls}
      </div>
      {kind === 'schedule' ? (
        <ScheduleImport
          key={w.year}
          roster={w.roster}
          base={w.unsaved.base}
          cells={w.cells}
          year={w.year}
          lookup={w.lookup}
          shown={w.month}
          onCells={w.team.importCells}
        />
      ) : (
        <StaffImport
          roster={w.roster}
          year={w.year}
          onRoster={(next, message) =>
            w.team.updateRoster(next, message, 'Excel import')
          }
        />
      )}
    </div>
  )
}
