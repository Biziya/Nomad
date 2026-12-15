// Team labels and department borders can change row height. Read a logarithmic
// number of actual row edges instead of assuming every worker takes 34 pixels.
export function visibleRows(
  count: number,
  rect: (i: number) => { top: number; bottom: number },
  top: number,
  bottom: number,
  previous?: { start: number; end: number },
) {
  // Leave a buffer on both sides so a small scroll needs no React update.
  if (
    previous &&
    previous.end <= count &&
    (previous.start === 0 || rect(previous.start + 7).bottom <= top) &&
    (previous.end === count || rect(previous.end - 8).top >= bottom)
  )
    return previous
  function firstAfter(edge: 'top' | 'bottom', y: number) {
    let lo = 0,
      hi = count
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (rect(mid)[edge] <= y) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  const buffer = 16
  return {
    start: Math.max(0, firstAfter('bottom', top) - buffer),
    end: Math.min(count, firstAfter('top', bottom) + buffer),
  }
}

// Native Tab order needs both entry points and the next row in either direction.
export function renderDays(
  row: number,
  count: number,
  range: ReturnType<typeof visibleRows> | null,
  pinned: number | null,
) {
  return (
    !range ||
    row === 0 ||
    row === count - 1 ||
    (row >= range.start && row < range.end) ||
    (pinned !== null && Math.abs(row - pinned) <= 1)
  )
}

export function columnCodes(
  rows: { id: string; days: string[] }[],
  days: { index: number }[],
  changes: Record<string, string>,
) {
  return days.map(({ index }) => {
    const codes = new Set<string>()
    for (const row of rows) {
      const code = changes[row.id + '-' + index] ?? row.days[index]
      if (code) codes.add(code)
    }
    return [...codes]
  })
}
