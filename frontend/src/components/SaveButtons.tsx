import { CheckCheck, Save, Undo2 } from 'lucide-react'
import { saveLabel } from '../app/pending'

/**
 * Save and Discard. Save is always shown so managers know where it is:
 * "All saved" when nothing waits, otherwise "Save (N)", which opens the review.
 */
export function SaveButtons({
  count,
  save,
  discard,
}: {
  count: number
  save: () => void
  discard: () => void
}) {
  return (
    <span className="save-buttons" role="group" aria-label="Unsaved changes">
      {count > 0 && (
        <button
          className="action-button"
          title="Drop every unsaved change (Undo brings them back)"
          onClick={discard}
        >
          <Undo2 /> Discard
        </button>
      )}
      <button
        className={'action-button ' + (count > 0 ? 'save-pending' : '')}
        disabled={count === 0}
        title={
          count > 0
            ? 'Review and save to the database (Ctrl+S)'
            : 'Nothing to save'
        }
        onClick={save}
      >
        {count > 0 ? <Save /> : <CheckCheck />} {saveLabel(count)}
      </button>
    </span>
  )
}
