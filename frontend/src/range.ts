export type Point = { row: number; col: number }
export type Range = { start: Point; end: Point }
export type Changes = Record<string, string>
export type Employee = { id: string; name: string; days: string[] }

export function bounds({ start, end }: Range) {
  return {
    top: Math.min(start.row, end.row),
    bottom: Math.max(start.row, end.row),
    left: Math.min(start.col, end.col),
    right: Math.max(start.col, end.col),
  }
}

export function includes(range: Range | null, p: Point) {
  if (!range) return false
  const { left, right, top, bottom } = bounds(range)
  return p.row >= top && p.row <= bottom && p.col >= left && p.col <= right
}

function each(range: Range, visit: (p: Point) => void) {
  const { left, right, top, bottom } = bounds(range)
  for (let row = top; row <= bottom; row++)
    for (let col = left; col <= right; col++) visit({ row, col })
}

export function shiftRange(
  source: Range,
  dy: number,
  dx: number,
  height: number,
  width: number,
) {
  const shift = (p: Point) => ({ row: p.row + dy, col: p.col + dx })
  const dest = { start: shift(source.start), end: shift(source.end) }
  const { top, bottom, left, right } = bounds(dest)
  return top < 0 || left < 0 || bottom >= height || right >= width ? null : dest
}
export function applyRange(
  rows: Pick<Employee, 'id' | 'days'>[],
  offset: number,
  changes: Changes,
  source: Range,
  action: string | { dx: number; dy: number; copy: boolean },
) {
  const next = { ...changes }
  const key = (p: Point) => rows[p.row].id + '-' + (offset + p.col)
  if (typeof action === 'string') {
    each(source, (p) => (next[key(p)] = action))
  } else {
    if (!action.copy) each(source, (p) => (next[key(p)] = ''))
    // Read from the original values even when the source and destination overlap.
    each(
      source,
      (p) =>
        (next[key({ row: p.row + action.dy, col: p.col + action.dx })] =
          changes[key(p)] ?? rows[p.row].days[offset + p.col]),
    )
  }
  return next
}
export function affectedRows<T>(rows: T[], ...ranges: Range[]) {
  const boxes = ranges.map(bounds)
  return rows.filter((_, i) => boxes.some((b) => i >= b.top && i <= b.bottom))
}
