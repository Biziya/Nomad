import { Trash2, UserRoundPen, PencilLine } from 'lucide-react'
import { Modal } from '../components/Modal'
import { displayName, type Unit, type Roster, type Worker } from './team'
import { RosterEditor } from './RosterEditor'

export type EditTarget =
  | { kind: 'department'; name: string }
  | { kind: 'team'; unit: Unit }
  | { kind: 'worker'; worker: Worker }
  | { kind: 'delete'; name: string; team?: string }

export function editMessage(target: EditTarget) {
  switch (target.kind) {
    case 'delete':
      return target.team ? 'Team deleted.' : 'Department deleted.'
    case 'worker':
      return 'Worker updated.'
    case 'department':
      return 'Department renamed.'
    case 'team':
      return 'Team renamed.'
  }
}

export function RosterDialog({
  target,
  roster,
  apply,
  close,
}: {
  target: EditTarget
  roster: Roster
  apply: (next: Roster, message?: string) => void
  close: () => void
}) {
  return (
    <Modal
      icon={
        target.kind === 'delete'
          ? Trash2
          : target.kind === 'worker'
            ? UserRoundPen
            : PencilLine
      }
      title={
        target.kind === 'delete'
          ? target.team
            ? 'Delete team?'
            : 'Delete department?'
          : target.kind === 'worker'
            ? 'Edit ' + displayName(target.worker)
            : 'Rename ' + target.kind
      }
      close={close}
    >
      <RosterEditor
        roster={roster}
        target={target}
        apply={apply}
        close={close}
      />
    </Modal>
  )
}
