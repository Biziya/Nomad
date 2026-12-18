import { editMessage, RosterDialog, type EditTarget } from './RosterDialog'
import { DropList } from './DropList'
import { TransferDialog, type Transfer } from './TransferDialog'
import type { useWorkerDrag } from './useWorkerDrag'
import { moveWorker, type Roster } from './team'

/** Manager-only team dialogs: drag targets, transfers and roster edits. */
export function TeamDialogs({
  roster,
  drag,
  dropTargets,
  transfer,
  setTransfer,
  target,
  setTarget,
  updateRoster,
}: {
  roster: Roster
  drag: ReturnType<typeof useWorkerDrag>
  /** The schedule's drop list; the People page has its own drop targets. */
  dropTargets: boolean
  transfer: Transfer | null
  setTransfer: (transfer: Transfer | null) => void
  target: EditTarget | null
  setTarget: (target: EditTarget | null) => void
  updateRoster: (next: Roster, message: string, label?: string) => boolean
}) {
  return (
    <>
      {dropTargets && <DropList drag={drag} teams={roster.teams} />}
      {transfer && (
        <TransferDialog
          transfer={transfer}
          cancel={() => setTransfer(null)}
          accept={() => {
            if (
              updateRoster(
                moveWorker(roster, transfer.worker.id, transfer.unit),
                'Worker moved.',
                'worker move',
              )
            )
              setTransfer(null)
          }}
        />
      )}
      {target && (
        <RosterDialog
          roster={roster}
          target={target}
          apply={(next, message) =>
            updateRoster(next, message ?? editMessage(target))
          }
          close={() => setTarget(null)}
        />
      )}
    </>
  )
}
