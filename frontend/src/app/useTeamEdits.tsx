import { useState, type ReactNode } from 'react'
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
 * Manager team edits: moves, edits, renames and additions. Each one becomes
 * an unsaved change (with undo) and reaches the database on the next Save.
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
  const [managing, setManaging] = useState(false)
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

  return {
    drag,
    target,
    setTarget,
    managing,
    setManaging,
    refreshDirectory: () => refreshDirectory((n) => n + 1),
    busy: !!(target || transfer || drag.worker),
    dialogs: (
      controls: ReactNode,
      current: string,
      showDepartment: (name: string) => void,
    ) =>
      manager && (
        <TeamDialogs
          roster={roster}
          drag={drag}
          notify={notify}
          controls={controls}
          current={current}
          revision={revision}
          managing={managing}
          setManaging={setManaging}
          transfer={transfer}
          setTransfer={setTransfer}
          target={target}
          setTarget={setTarget}
          updateRoster={updateRoster}
          showDepartment={showDepartment}
        />
      ),
  }
}
