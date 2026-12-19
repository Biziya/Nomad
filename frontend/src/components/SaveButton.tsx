import { Save } from 'lucide-react'

const label = (count: number, importing: boolean) =>
  'Save to database, ' +
  (count > 0
    ? count + (count === 1 ? ' unsaved change' : ' unsaved changes')
    : importing
      ? 'the timesheet in the preview'
      : 'nothing to save')

/**
 * The one "Save to database", top right on every page: grey with nothing to
 * save, blue once there is something (unsaved changes, with their count, or
 * on the Import page a timesheet ready to save).
 */
export function SaveButton({
  count,
  ready = count > 0,
  importing = false,
  saving,
  save,
}: {
  count: number
  ready?: boolean
  importing?: boolean
  saving: boolean
  save: () => void
}) {
  return (
    <button
      className={'action-button save-button' + (ready ? ' has-changes' : '')}
      aria-label={saving ? 'Saving to database' : label(count, importing)}
      disabled={!ready || saving}
      title={
        importing
          ? 'Save the timesheet to the database (Ctrl+S)'
          : ready
            ? 'Save every change to the database (Ctrl+S)'
            : 'Nothing to save'
      }
      onClick={save}
    >
      <Save /> {saving ? 'Saving…' : 'Save to database'}
      {count > 0 && !saving && <span className="save-count">{count}</span>}
    </button>
  )
}
