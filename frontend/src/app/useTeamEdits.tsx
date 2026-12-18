import { useState } from 'react'
import type { useHistory } from '../shared/useHistory'
import type { Notify } from '../shared/toasts'
import { TeamDialogs } from '../team/TeamDialogs'
import type { EditTarget } from '../team/RosterEditor'
import type { Transfer } from '../team/TransferPrompts'
import { useWorkerDrag } from '../team/useWorkerDrag'
import type { Roster } from '../team/team'
import type { usePending } from './usePending'
import { renameOf } from './rosterChanges'

/**
 * Manager team edits: moves, edits, renames, additions and imports. Each one
 * becomes an unsaved change (with undo) and reaches the database on the next Save.
 */
export function useTeamEdits({
  manager,
  unsaved,
  history,
  notify,
  changed,
}: {
  manager: boolean
  unsaved: ReturnType<typeof usePending>
  history: ReturnType<typeof useHistory>
  notify: Notify
  changed: () => void
}) {
  const [revision, refreshDirectory] = useState(0)
  const [transfer, setTransfer] = useState<Transfer | null>(null)
  const [target, setTarget] = useState<EditTarget | null>(null)
  const drag = useWorkerDrag(manager, (worker, unit) =>
    setTransfer({ worker, unit }),
  )
  const roster = unsaved.roster

  function updateRoster(next: Roster, message: string, label = 'team change') {
    const pending = unsaved.pending
    const rename = target ? renameOf(roster, next, target) : undefined
    const after = {
      ...pending,
      roster: next,
      renames: rename ? [...pending.renames, rename] : pending.renames,
    }
    if (!history.commit(label, pending, after, unsaved.set, true)) return false
    changed()
    notify('success', message + ' Save to keep it.', 'Not saved yet')
    setTarget(null)
    return true
  }

  /** An Excel schedule import: one undoable step of unsaved cells. */
  function importCells(cells: Record<string, string>, message: string) {
    const pending = unsaved.pending
    const done = history.commit(
      'Excel import',
      pending,
      { ...pending, cells },
      unsaved.set,
    )
    if (done) {
      changed()
      notify('success', message + ' Save to keep it.', 'Not saved yet')
    }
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
