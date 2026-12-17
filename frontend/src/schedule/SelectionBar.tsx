import type { ReactNode } from 'react'
import { Eraser, Save, Tags, Undo2, Users, X } from 'lucide-react'

/** The action bar above the grid. Keeps its height so the table never jumps. */
export function SelectionBar({
  guest,
  controls,
  unsaved,
  save,
  discard,
  employees,
  count,
  selecting,
  edit,
  clear,
  deselect,
}: {
  guest: boolean
  controls: ReactNode
  unsaved: number
  save: () => void
  discard: () => void
  employees: number
  count: number
  selecting: boolean
  edit: () => void
  clear: () => void
  deselect: () => void
}) {
  return (
    <div className="line mb-2 min-h-10 flex-wrap gap-y-2 text-[13px]">
      <div className="actions gap-3">
        {!guest && controls}
        <span className="flex items-center gap-1.5 font-medium text-muted">
          <Users className="size-4" />
          {employees} {employees === 1 ? 'employee' : 'employees'}
        </span>
        {!guest && unsaved > 0 && (
          <span className="unsaved" role="group" aria-label="Unsaved changes">
            <span className="unsaved-count">{unsaved} unsaved</span>
            <button className="action-button" onClick={discard}>
              <Undo2 /> Discard
            </button>
            <button className="action-button primary-action" onClick={save}>
              <Save /> Save
            </button>
          </span>
        )}
      </div>
      {guest ? (
        <span className="rounded-full bg-slate-100 px-3 py-1 text-muted">
          Guest · View only
        </span>
      ) : (
        selecting && (
          <div
            className="selection-actions"
            role="toolbar"
            aria-label="Selected cells"
          >
            <span className="selection-count">
              {count} {count === 1 ? 'cell' : 'cells'} selected
            </span>
            <button className="action-button primary-action" onClick={edit}>
              <Tags /> Assign code
            </button>
            <button className="action-button danger-action" onClick={clear}>
              <Eraser /> Clear
            </button>
            <button
              className="icon-button"
              aria-label="Deselect"
              title="Deselect (Esc)"
              onClick={deselect}
            >
              <X />
            </button>
          </div>
        )
      )}
    </div>
  )
}
