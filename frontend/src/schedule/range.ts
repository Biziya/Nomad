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

type GridRow = Pick<Employee, 'id' | 'days'>

export function blockFromRange(
  rows: GridRow[],
  offset: number,
  changes: Changes,
  range: Range,
) {
  const { top, bottom, left, right } = bounds(range)
  return rows.slice(top, bottom + 1).map((row) =>
    Array.from({ length: right - left + 1 }, (_, i) => {
      const day = offset + left + i
      return changes[row.id + '-' + day] ?? row.days[day] ?? ''
    }),
  )
}

export function writeBlock(block: string[][]) {
  // Windows Excel treats a final lone LF as another row, clearing cells below.
  return block.map((row) => row.join('\t') + '\r\n').join('')
}

export function readBlock(text: string) {
  // Excel terminates the final row with CRLF. Do not trim empty cells.
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\n$/, '')
    .split('\n')
    .map((line) => line.split('\t').map((cell) => cell.trim()))
}

export function pasteBlock(
  rows: GridRow[],
  offset: number,
  width: number,
  changes: Changes,
  selection: Range,
  block: string[][],
  codes: Set<string>,
) {
  const height = block.length
  const columns = block[0]?.length
  if (!columns || block.some((row) => row.length !== columns))
    throw Error('Copy a rectangular block of cells.')
  const unknown = new Set(
    block.flat().filter((code) => code && !codes.has(code)),
  )
  if (unknown.size)
    throw Error(
      'Unknown shift codes: ' +
        [...unknown].join(', ') +
        '. Nothing was pasted.',
    )
  const { top, bottom, left, right } = bounds(selection)
  const end = {
    row: Math.min(rows.length - 1, Math.max(bottom, top + height - 1)),
    col: Math.min(width - 1, Math.max(right, left + columns - 1)),
  }
  const range = { start: { row: top, col: left }, end }
  const next = { ...changes }
  each(range, ({ row, col }) => {
    next[rows[row].id + '-' + (offset + col)] =
      block[(row - top) % height][(col - left) % columns]
  })
  return { next, range, count: (end.row - top + 1) * (end.col - left + 1) }
}
