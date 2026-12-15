import { useState, useRef, type PointerEvent } from 'react'

type Point = { row: number; col: number }
type Range = { start: Point; end: Point }
type Drag = {
  origin: Point
  source: Range | null
  moved: boolean
  last?: Point
}
type Changes = Record<string, string>
type Employee = { id: string; name: string; days: string[] }

function bounds({ start, end }: Range) {
  return {
    top: Math.min(start.row, end.row),
    bottom: Math.max(start.row, end.row),
    left: Math.min(start.col, end.col),
    right: Math.max(start.col, end.col),
  }
}

function includes(range: Range | null, p: Point) {
  if (!range) return false
  const { left, right, top, bottom } = bounds(range)
  return p.row >= top && p.row <= bottom && p.col >= left && p.col <= right
}

function each(range: Range, visit: (p: Point) => void) {
  const { left, right, top, bottom } = bounds(range)
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) visit({ row, col })
}

export function useRange(
  rows: Employee[],
  offset: number,
  width: number,
  changes: Changes,
  save: (next: Changes) => boolean,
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
  function commit(next: Changes) {
    if (!save(next)) return false
    edit(false)
    return true
  }
  function assign(code: string) {
    if (!range) return
    const next = { ...changes }
    each(range, (p) => (next[key(p)] = code))
    commit(next)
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
    const shift = (p: Point) => ({ row: p.row + dy, col: p.col + dx })
    const dest = {
      start: shift(action.source.start),
      end: shift(action.source.end),
    }
    const { top, bottom, left, right } = bounds(dest)
    if (top < 0 || left < 0 || bottom >= rows.length || right >= width) {
      preview(null)
      return
    }
    if (!finish) {
      preview(dest)
      return
    }
    preview(null)
    if (!dx && !dy) return
    const next = { ...changes }
    if (!e.ctrlKey && !e.metaKey)
      each(action.source, (p) => (next[key(p)] = ''))
    // Always read from the original grid, including for overlapping moves.
    each(action.source, (p) => (next[key(shift(p))] = value(p)))
    if (commit(next)) select(dest)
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
