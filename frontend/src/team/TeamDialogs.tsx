import type { ReactNode } from 'react'
import { Modal } from '../components/Modal'
import type { Notify } from '../shared/toasts'
import { ManageTeam } from './ManageTeam'
import { editMessage, RosterDialog, type EditTarget } from './RosterEditor'
import { DropList, TransferDialog, type Transfer } from './TransferPrompts'
import type { useWorkerDrag } from './useWorkerDrag'
import { mergeRoster, moveWorker, type Roster } from './team'

/** Manager-only team dialogs: drag targets, transfers, People & teams and roster edits. */
export function TeamDialogs({
  roster,
  drag,
  notify,
  controls,
  saveButtons,
  current,
  revision,
  managing,
  setManaging,
  transfer,
  setTransfer,
  target,
  setTarget,
  updateRoster,
  showDepartment,
  excel,
}: {
  roster: Roster
  drag: ReturnType<typeof useWorkerDrag>
  notify: Notify
  controls: ReactNode
  /** Save and Discard, shown under People & teams so imports can be saved there. */
  saveButtons: ReactNode
  current: string
  revision: number
  managing: boolean
  setManaging: (open: boolean) => void
  transfer: Transfer | null
  setTransfer: (transfer: Transfer | null) => void
  target: EditTarget | null
  setTarget: (target: EditTarget | null) => void
  updateRoster: (next: Roster, message: string, label?: string) => boolean
  showDepartment: (department: string) => void
  excel: Parameters<typeof ManageTeam>[0]['excel']
}) {
  return (
    <>
      {!managing && <DropList drag={drag} teams={roster.teams} />}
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
      {managing && (
        <Modal title="People & teams" close={() => setManaging(false)}>
          <ManageTeam
            key={revision}
            notify={notify}
            controls={controls}
            drag={drag}
            roster={roster}
            edit={setTarget}
            current={current}
            excel={excel}
            apply={(batch, message) => {
              if (updateRoster(mergeRoster(roster, batch), message)) {
                if (batch.workers.length === 1)
                  showDepartment(batch.workers[0].department)
                if (batch.workers.length) setManaging(false)
                return true
              }
              return false
            }}
          />
          <div className="team-save">
            <span>Changes here reach the database only when you save.</span>
            {saveButtons}
          </div>
        </Modal>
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
