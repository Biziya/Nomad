import { Trash2 } from 'lucide-react'
import { Modal } from '../components/Modal'

/**
 * Asks before deleting ticked codes. Codes in use are named and kept; only
 * the others are deleted, and Delete is off when none can go.
 */
export function DeleteCodesDialog({
  deletable,
  kept,
  close,
  onDelete,
}: {
  deletable: string[]
  /** "UB is used on 120 schedule days", one per code that stays. */
  kept: string[]
  close: () => void
  onDelete: () => void
}) {
  const n = deletable.length
  const title = n
    ? 'Delete ' + n + (n === 1 ? ' code?' : ' codes?')
    : 'These codes are in use'
  return (
    <Modal icon={Trash2} title={title} close={close}>
      <div role="alertdialog" aria-label={title} className="grid gap-[14px]">
        {n > 0 && (
          <p>
            <strong>{deletable.join(', ')}</strong>. This can't be undone after
            you save to the database.
          </p>
        )}
        {kept.length > 0 && (
          <div className="text-[13px]">
            <p>{n ? 'These stay, because they are in use:' : "They can't be deleted:"}</p>
            <ul className="list-disc pl-[20px]">
              {kept.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="line justify-end">
          <button type="button" className="control" data-autofocus onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="primary danger"
            disabled={!n}
            onClick={() => {
              onDelete()
              close()
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </Modal>
  )
}
