import type { ReactNode } from 'react'
import { Pencil, ArrowDownUp, Eraser, Tags, Users, X } from 'lucide-react'

/** The action bar above the grid. Keeps its height so the table never jumps. */
export function SelectionBar({
  arrange,
  guest,
  controls,
  employees,
  count,
  selecting,
  edit,
  clear,
  deselect,
}: {
  arrange?: {
    active: boolean
    title: string
    disabled: boolean
    toggle: () => void
  }
  guest: boolean
  controls: ReactNode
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
      </div>
      {guest ? (
        <span className="rounded-full bg-hover px-3 py-1 text-muted">
          Guest · View only
        </span>
      ) : (
        selecting && (
          <div
            className="selection-actions ml-auto"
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
      {arrange && (
        <div className="mode-buttons flex justify-end">
          <button
            className={
              'control h-8 min-w-[146px] font-semibold ' +
              (arrange.active ? 'arrange' : 'edit')
            }
            role="switch"
            aria-label="Arrange mode"
            aria-checked={arrange.active}
            disabled={arrange.disabled}
            title={arrange.title}
            onClick={arrange.toggle}
          >
            {arrange.active ? <ArrowDownUp /> : <Pencil />}
            {arrange.active ? 'Arrange mode' : 'Edit mode'}
          </button>
        </div>
      )}
    </div>
  )
}
