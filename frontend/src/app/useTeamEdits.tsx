import { useState } from 'react'
import { TeamDialogs } from '../team/TeamDialogs'
import type { EditTarget } from '../team/RosterEditor'
import type { Transfer } from '../team/TransferPrompts'
import { useWorkerDrag } from '../team/useWorkerDrag'
import type { Roster } from '../team/team'
import type { usePending } from './usePending'
import { renameOf } from './rosterChanges'

/**
 * Manager team edits: moves, edits, renames, additions and imports. Each one
 * saves right away, as one undo step.
 */
export function useTeamEdits({
  manager,
  unsaved,
  changed,
}: {
  manager: boolean
  unsaved: ReturnType<typeof usePending>
  changed: () => void
}) {
  const [revision, refreshDirectory] = useState(0)
  const [transfer, setTransfer] = useState<Transfer | null>(null)
  const [target, setTarget] = useState<EditTarget | null>(null)
  const drag = useWorkerDrag(manager, (worker, unit) =>
    setTransfer({ worker, unit }),
  )
  const roster = unsaved.roster

  // message is kept for the callers; the Saved toast confirms the save itself.
  function updateRoster(next: Roster, _message: string, label = 'team change') {
    const pending = unsaved.pending
    const rename = target ? renameOf(roster, next, target) : undefined
    const after = {
      ...pending,
      roster: next,
      renames: rename ? [...pending.renames, rename] : pending.renames,
    }
    if (!unsaved.commit(label, after, true)) return false
    changed()
    setTarget(null)
    return true
  }

  /** An Excel schedule import: one undoable step of unsaved cells. */
  function importCells(cells: Record<string, string>) {
    const done = unsaved.commit('Excel import', { ...unsaved.pending, cells })
    if (done) changed()
    return done
  }

  return {
    drag,
    target,
    setTarget,
    updateRoster,
    importCells,
    /** Changes after an undone team step, so the People page redraws. */
    revision,
    refreshDirectory: () => refreshDirectory((n) => n + 1),
    busy: !!(target || transfer || drag.worker),
    /** Drop targets (schedule only), the move prompt and the edit dialog. */
    dialogs: (onSchedule: boolean) =>
      manager && (
        <TeamDialogs
          roster={roster}
          drag={drag}
          dropTargets={onSchedule}
          transfer={transfer}
          setTransfer={setTransfer}
          target={target}
          setTarget={setTarget}
          updateRoster={updateRoster}
        />
      ),
  }
}
