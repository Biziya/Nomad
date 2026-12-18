import { ArrowRightLeft } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Review } from '../components/Review'
import { displayName, type Unit, type Worker } from './team'

export type Transfer = { worker: Worker; unit: Unit }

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
