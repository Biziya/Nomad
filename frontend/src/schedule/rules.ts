type Changes = Record<string, string>
type Row = { id: string; days: string[]; name: string }

export function validateSchedule(
  rows: Row[],
  before: Changes,
  draft: Changes,
  year: number,
) {
  const next = { ...draft }
  const date = (i: number) => new Date(year, 0, i + 1)
  const label = (i: number) =>
    date(i).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  for (const row of rows) {
    const key = (i: number) => row.id + '-' + i
    const old = row.days.map((v, i) => before[key(i)] ?? v)
    const values = row.days.map((v, i) => draft[key(i)] ?? v)
    const changed = (i: number) => values[i] !== old[i]
    if (!values.some((_, i) => changed(i))) continue
    let start = -1
    for (let i = 0; i < values.length; i++) {
      if (changed(i) && values[i] === 'UB' && [0, 6].includes(date(i).getDay()))
        throw Error(
          row.name +
            ' · ' +
            label(i) +
            ' is a weekend. Choose a code other than UB.',
        )
      if (values[i] === 'R+T') {
        if (
          start >= 0 &&
          (changed(i) || changed(start)) &&
          values.includes('S+T', i + 1)
        )
          throw Error(
            row.name +
              ' · ' +
              label(i) +
              ' has a second R+T. Only S can go between R+T and S+T.',
          )
        start = i
        continue
      }
      if (values[i] !== 'S+T' || start < 0) continue
      // Keep pre-existing exceptions editable without blocking unrelated changes.
      const newPair =
        changed(start) ||
        changed(i) ||
        old.slice(start + 1, i).some((v) => v === 'R+T' || v === 'S+T')
      for (let j = start + 1; j < i; j++) {
        if (!newPair && !changed(j)) continue
        if (values[j] && values[j] !== 'S')
          throw Error(
            row.name +
              ' · ' +
              label(j) +
              ' has ' +
              values[j] +
              '. Only S can go between R+T and S+T.',
          )
        next[key(j)] = 'S'
      }
      start = -1
    }
  }
  return next
}
