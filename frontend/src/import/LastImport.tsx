import { useState } from 'react'
import { Undo2 } from 'lucide-react'
import { period, type TimesheetImportInfo } from './timesheet'

/**
 * The latest saved timesheet and, while nobody has edited its days since,
 * Undo: a second click confirms, then everything it changed goes back.
 */
export function LastImport({
  last,
  busy,
  onUndo,
}: {
  last: TimesheetImportInfo | null
  busy: boolean
  onUndo: (id: number) => void
}) {
  const [asking, setAsking] = useState(false)
  if (!last) return null
  const when = new Date(last.importedAt).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <p className="last-import">
      <span>
        Last import: <b>{last.fileName}</b> ({last.department},{' '}
        {period(last.first, last.last)}) by {last.importedBy}, {when}
        {last.canUndo ? '' : ' — undone'}.
      </span>
      {last.canUndo && (
        <button
          type="button"
          className={'action-button' + (asking ? ' danger-action' : '')}
          disabled={busy}
          onClick={() => {
            if (!asking) return setAsking(true)
            setAsking(false)
            onUndo(last.id)
          }}
          onBlur={() => setAsking(false)}
        >
          <Undo2 />
          {asking ? 'Click again to undo it' : 'Undo this import'}
        </button>
      )}
    </p>
  )
}
