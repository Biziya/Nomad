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
export function useRange(
  rows: Employee[],
  offset: number,
  width: number,
  changes: Changes,
  save: (next: Changes, affected: Employee[]) => boolean,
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
  function commit(next: Changes, ...ranges: Range[]) {
    if (!save(next, affectedRows(rows, ...ranges))) return false
    edit(false)
    return true
  }
  function assign(code: string) {
    if (!range) return
    commit(applyRange(rows, offset, changes, range, code), range)
  }
  function begin(e: PointerEvent<HTMLButtonElement>, p: Point) {
    if (e.button !== 0 || !e.isPrimary) return
    const source = !e.shiftKey && includes(range, p) ? range : null
    drag.current = { origin: p, source, moved: false }
    if (!source)
      select({ start: e.shiftKey && range ? range.start : p, end: p })
    if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
  }
  function track(e: PointerEvent<HTMLButtonElement>, finish = false) {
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
    if (commit(next, action.source, dest)) select(dest)
  }
  function props(p: Point) {
    const selected = includes(range, p)
    return {
      'data-row': p.row,
      'data-col': p.col,
      'aria-pressed': selected,
      'data-drop': includes(target, p) || undefined,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => begin(e, p),
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => track(e),
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => track(e, true),
      onPointerCancel: reset,
      onClick: (e: React.MouseEvent) => {
        if (e.detail !== 0) return
        if (!selected) select({ start: p, end: p })
        edit(true)
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') reset()
        if (selected && (e.key === 'Delete' || e.key === 'Backspace')) {
          e.preventDefault()
          assign('')
        }
      },
    }
  }
  return {
    range,
    count,
    editing,
    edit,
    assign,
    reset,
    props,
    code: range && count === 1 ? value(range.start) : null,
  }
}
