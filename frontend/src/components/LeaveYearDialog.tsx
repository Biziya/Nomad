import { TriangleAlert } from 'lucide-react'
import { Modal } from './Modal'

/** Leaving a year with unsaved edits: Save, Discard or Stay. */
export function LeaveYearDialog({
  count,
  year,
  saving,
  save,
  discard,
  stay,
}: {
  count: number
  year: number
  saving: boolean
  save: () => void
  discard: () => void
  stay: () => void
}) {
  return (
    <Modal icon={TriangleAlert} title="Save first?" close={stay}>
      <p className="mt-3">
        You have {count} unsaved {count === 1 ? 'change' : 'changes'} in {year}.
        Save {count === 1 ? 'it' : 'them'} before you switch year, or discard{' '}
        {count === 1 ? 'it' : 'them'}.
      </p>
      <div className="mt-[18px] flex flex-wrap justify-end gap-2">
        <button className="action-button" data-autofocus onClick={stay}>
          Stay
        </button>
        <button className="action-button danger-action" onClick={discard}>
          Discard
        </button>
        <button
          className="action-button save-button has-changes"
          disabled={saving}
          onClick={save}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Modal>
  )
}
