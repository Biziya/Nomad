import { Modal } from './Modal'

export function RefreshDialog({
  cancel,
  confirm,
}: {
  cancel: () => void
  confirm: () => void
}) {
  return (
    <Modal title="Refresh data?" close={cancel}>
      <p>
        Another tab changed the saved data. Refreshing will clear undo and redo
        history for this tab.
      </p>
      <div className="line">
        <button type="button" className="control" onClick={cancel}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={confirm}>
          Refresh
        </button>
      </div>
    </Modal>
  )
}
