import { useState, useRef, type PointerEvent } from 'react'
import {
  applyRange,
  affectedRows,
  shiftRange,
  bounds,
  includes,
  type Point,
  type Range,
  type Employee,
  type Changes,
} from './range'
type Drag = {
  origin: Point
  source: Range | null
  moved: boolean
  last?: Point
}
/** The grid cell a pointer event hit, from its data-row and data-col. */
function point(element: EventTarget) {
  if (
    !(element instanceof HTMLButtonElement) ||
    element.dataset.row === undefined
  )
    return null
  return { row: Number(element.dataset.row), col: Number(element.dataset.col) }
}

export function useRange(
  rows: Employee[],
  offset: number,
  width: number,
  changes: Changes,
  save: (next: Changes, affected: Employee[], message?: string) => boolean,
) {
  const [range, select] = useState<Range | null>(null)
  const [target, preview] = useState<Range | null>(null)
  const [editing, edit] = useState(false)
  const drag = useRef<Drag | null>(null)
  const box = range && bounds(range)
  const count = box
    ? (box.right - box.left + 1) * (box.bottom - box.top + 1)
    : 0

  function reset() {
    drag.current = null
    select(null)
    preview(null)
    edit(false)
  }
  function key(p: Point) {
    return rows[p.row].id + '-' + (offset + p.col)
  }
  function value(p: Point) {
    return changes[key(p)] ?? rows[p.row].days[offset + p.col]
  }
  function commit(
    next: Changes,
    message: string | undefined,
    ...ranges: Range[]
  ) {
    if (!save(next, affectedRows(rows, ...ranges), message)) return false
    edit(false)
    return true
  }
  function assign(code: string) {
    if (!range) return
    commit(
      applyRange(rows, offset, changes, range, code),
      count > 1 ? count + ' cells updated.' : undefined,
      range,
    )
  }
  function begin(e: PointerEvent<HTMLTableElement>, p: Point) {
    if (e.button !== 0 || !e.isPrimary) return
    const source = !e.shiftKey && includes(range, p) ? range : null
    drag.current = { origin: p, source, moved: false }
    if (!source)
      select({ start: e.shiftKey && range ? range.start : p, end: p })
    if (e.nativeEvent.isTrusted)
      (e.target as HTMLButtonElement).setPointerCapture(e.pointerId)
  }
  function track(e: PointerEvent<HTMLTableElement>, finish = false) {
    const action = drag.current
    if (!action || !e.isPrimary) return
    const cell = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>('[data-row]')
    if (finish) drag.current = null
    if (!cell) {
      action.last = undefined
      preview(null)
      return
    }
    const end = { row: Number(cell.dataset.row), col: Number(cell.dataset.col) }
    if (!finish && action.last?.row === end.row && action.last.col === end.col)
      return
    action.last = end
    const dy = end.row - action.origin.row,
      dx = end.col - action.origin.col
    if (!dx && !dy && !action.moved) {
      if (finish && action.source) edit(true)
      return
    }
    action.moved = true
    if (!action.source) {
      select((current) => current && { ...current, end })
      return
    }
    const dest = shiftRange(action.source, dy, dx, rows.length, width)
    if (!dest) {
      preview(null)
      return
    }
    if (!finish) {
      preview(dest)
      return
    }
    preview(null)
    if (!dx && !dy) return
    const copy = e.ctrlKey || e.metaKey
    const next = applyRange(rows, offset, changes, action.source, {
      dx,
      dy,
      copy,
    })
    const message =
      count +
      (count === 1 ? ' cell ' : ' cells ') +
      (copy ? 'copied.' : 'moved.')
    if (commit(next, message, action.source, dest)) select(dest)
  }

  // Delegate events so unchanged rows always use the latest selection and edits.
  const events = {
    onPointerDown: (e: PointerEvent<HTMLTableElement>) => {
      const p = point(e.target)
      if (p) begin(e, p)
    },
    onPointerMove: (e: PointerEvent<HTMLTableElement>) => track(e),
    onPointerUp: (e: PointerEvent<HTMLTableElement>) => track(e, true),
    onPointerCancel: () => {
      if (drag.current) reset()
    },
    onClick: (e: React.MouseEvent) => {
      const p = point(e.target)
      if (!p || e.detail !== 0) return
      if (!includes(range, p)) select({ start: p, end: p })
      edit(true)
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const p = point(e.target)
      if (!p) return
      if (e.key === 'Escape') reset()
      if (includes(range, p) && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault()
        assign('')
      }
    },
  }
  return {
    range,
    count,
    editing,
    edit,
    assign,
    reset,
    events,
    target,
    code: range && count === 1 ? value(range.start) : null,
  }
}
