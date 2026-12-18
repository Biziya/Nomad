import { Save } from 'lucide-react'

const label = (count: number) =>
  'Save to database, ' +
  (count > 0
    ? count + (count === 1 ? ' unsaved change' : ' unsaved changes')
    : 'nothing to save')

/** "Save to database (3)": greyed out with nothing to save, blue with changes. */
export function SaveButton({
  count,
  saving,
  save,
}: {
  count: number
  saving: boolean
  save: () => void
}) {
  return (
    <button
      className={
        'action-button save-button' + (count > 0 ? ' has-changes' : '')
      }
      aria-label={saving ? 'Saving to database' : label(count)}
      disabled={count === 0 || saving}
      title={
        count > 0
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
