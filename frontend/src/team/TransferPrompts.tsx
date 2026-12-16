import { ArrowRightLeft } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Review } from '../components/Review'
import type { useWorkerDrag } from './useWorkerDrag'
import { displayName, type Unit, type Worker } from './team'

export type Transfer = { worker: Worker; unit: Unit }

export function DropList({
  drag,
  teams,
}: {
  drag: ReturnType<typeof useWorkerDrag>
  teams: Unit[]
}) {
  if (!drag.worker) return null
  return (
    <aside className="drop-list fixed right-[20px] top-[90px] z-9 max-h-[70vh] w-[min(300px,90vw)] flex-col items-stretch justify-start gap-[6px] rounded-[12px] border border-solid border-line bg-surface p-[14px] text-[13px] wrap-anywhere shadow-[0_6px_26px_#102e4930]">
      <strong>Move {displayName(drag.worker)} to</strong>
      {teams.map((unit) => (
        <div key={JSON.stringify(unit)} {...drag.destination(unit)}>
          {unit.department} / {unit.name}
        </div>
      ))}
    </aside>
  )
}

export function TransferDialog({
  transfer,
  cancel,
  accept,
}: {
  transfer: Transfer
  cancel: () => void
  accept: () => void
}) {
  const { worker, unit } = transfer
  return (
    <Modal
      icon={ArrowRightLeft}
      title={'Move ' + displayName(worker) + '?'}
      close={cancel}
    >
      <Review
        changes={[
          { label: 'From', after: worker.department + ' / ' + worker.team },
          { label: 'To', after: unit.department + ' / ' + unit.name },
        ]}
        note="Their shifts stay the same."
        action="Move worker"
        onCancel={cancel}
        onAccept={accept}
      />
    </Modal>
  )
}
