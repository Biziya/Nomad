import { Save, Undo2 } from 'lucide-react'
import { saveLabel } from '../app/pending'

/**
 * Save and Discard. Save is always shown so managers know where it is:
 * "Save to database" is greyed out with nothing to save; with changes it is
 * green with an amber count, and opens the review.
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
          className="action-button danger-action"
          title="Drop every unsaved change (Undo brings them back)"
          onClick={discard}
        >
          <Undo2 /> Discard
        </button>
      )}
      <button
        className={'action-button ' + (count > 0 ? 'primary-action' : '')}
        aria-label={saveLabel(count)}
        disabled={count === 0}
        title={
          count > 0
            ? 'Review and save to the database (Ctrl+S)'
            : 'Nothing to save'
        }
        onClick={save}
      >
        <Save /> Save to database
        {count > 0 && <span className="save-count">{count}</span>}
      </button>
    </span>
  )
}
