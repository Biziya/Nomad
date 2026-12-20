import { LoaderCircle, Save } from 'lucide-react'

const label = (count: number, importing: boolean) =>
  'Save to database, ' +
  (count > 0
    ? count + (count === 1 ? ' unsaved change' : ' unsaved changes')
    : importing
      ? 'the timesheet in the preview'
      : 'nothing to save')

/**
 * The one "Save to database", top right on every page: always green, faded
 * when there is nothing to save, a spinner while saving. It is ready with
 * unsaved changes (their count in amber) or, on the Import page, a
 * timesheet ready to save.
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
      aria-busy={saving || undefined}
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
      {saving ? <LoaderCircle className="spin" /> : <Save />}{' '}
      {saving ? 'Saving…' : 'Save to database'}
      {count > 0 && !saving && <span className="save-count">{count}</span>}
    </button>
  )
}
