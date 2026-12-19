import type { ReactNode } from 'react'
import { X } from 'lucide-react'

/**
 * "3 selected | actions… | Clear" above a list once anyone is ticked; before
 * that a hint in the same place, so ticking never moves the list under the mouse.
 */
export function SelectionBar({
  count,
  clear,
  danger,
  hint,
  children,
}: {
  count: number
  clear: () => void
  /** Red, for the Removed people tab. */
  danger?: boolean
  hint: string
  children: ReactNode
}) {
  if (!count)
    return <p className={'people-bar people-hint' + (danger ? ' danger' : '')}>{hint}</p>
  return (
    <div
      className={'selection-actions people-bar' + (danger ? ' danger' : '')}
      role="toolbar"
      aria-label="Selected people"
    >
      <span className="selection-count">{count} selected</span>
      {children}
      <button type="button" className="control ml-auto" onClick={clear}>
        <X /> Clear
      </button>
    </div>
  )
}

/** "Select all · Unselect all", top right of a people table. */
export function SelectAll({
  all,
  none,
  disabled,
}: {
  all: () => void
  none: () => void
  disabled?: boolean
}) {
  return (
    <span className="select-all">
      <button type="button" disabled={disabled} onClick={all}>
        Select all
      </button>
      <button type="button" disabled={disabled} onClick={none}>
        Unselect all
      </button>
    </span>
  )
}
