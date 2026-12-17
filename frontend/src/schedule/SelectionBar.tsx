import type { ReactNode } from 'react'
import { CalendarSync, Eraser, Repeat, Tags, Users, X } from 'lucide-react'

/** The action bar above the grid. Keeps its height so the table never jumps. */
export function SelectionBar({
  guest,
  controls,
  employees,
  count,
  selecting,
  edit,
  clear,
  deselect,
  fills,
}: {
  guest: boolean
  controls: ReactNode
  employees: number
  count: number
  selecting: boolean
  edit: () => void
  clear: () => void
  deselect: () => void
  /** Fill rotation and Fill from rosters; managers only. */
  fills?: { open: () => void; openRosters: () => void }
}) {
  return (
    <div className="line mb-2 min-h-10 flex-wrap gap-y-2 text-[13px]">
      <div className="actions gap-3">
        {!guest && controls}
        <span className="flex items-center gap-1.5 font-medium text-muted">
          <Users className="size-4" />
          {employees} {employees === 1 ? 'employee' : 'employees'}
        </span>
        {fills && (
          <>
            <button
              className="action-button"
              title="Repeat a pattern such as 14 days S, 14 days R"
              onClick={fills.open}
            >
              <Repeat /> Fill rotation
            </button>
            <button
              className="action-button"
              title="Fill each person from their own roster (14/14 or 5/4)"
              onClick={fills.openRosters}
            >
              <CalendarSync /> Fill from rosters
            </button>
          </>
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
