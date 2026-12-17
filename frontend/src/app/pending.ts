import type { ChangeSet } from '../shared/api'
import type { Entry } from '../data'
import type { Change } from '../components/Review'

/** Unsaved edits: cells keyed "workerId-dayIndex", and codes added since the last save. */
export type Pending = { cells: Record<string, string>; codes: Entry[] }

export const nothingPending: Pending = { cells: {}, codes: [] }

type Base = (workerId: string) => readonly string[] | undefined

/** Cells whose value differs from what the database sent. */
export function changedCells(cells: Record<string, string>, base: Base) {
  return Object.entries(cells).flatMap(([key, after]) => {
    const cut = key.lastIndexOf('-')
    const id = key.slice(0, cut)
    const day = Number(key.slice(cut + 1))
    const before = base(id)?.[day] ?? ''
    return before === after ? [] : [{ id, day, before, after }]
  })
}

export function pendingCount(pending: Pending, base: Base) {
  return changedCells(pending.cells, base).length + pending.codes.length
}

/** The body of POST /api/changes. */
export function toChangeSet(
  pending: Pending,
  base: Base,
  year: number,
): ChangeSet {
  return {
    year,
    cells: changedCells(pending.cells, base).map((c) => ({
      employeeId: Number(c.id),
      day: c.day,
      before: c.before,
      after: c.after,
    })),
    codes: pending.codes.map((c) => ({
      code: c.code,
      nameMn: c.mn,
      nameEn: c.en,
      color: c.color,
    })),
  }
}

/** "3 Mar" for day index 61 of a non-leap year. */
export function dayLabel(year: number, day: number) {
  const date = new Date(Date.UTC(year, 0, 1 + day))
  return (
    date.getUTCDate() +
    ' ' +
    date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  )
}

/** The review list: new codes first, then cells by person and date. */
export function reviewLines(
  set: ChangeSet,
  name: (employeeId: number) => string,
): Change[] {
  const codes = set.codes.map((c) => ({
    label: 'New code ' + c.code,
    after: c.nameEn + ' · ' + c.nameMn + ' · ' + c.color,
  }))
  const cells = [...set.cells]
    .sort(
      (a, b) =>
        name(a.employeeId).localeCompare(name(b.employeeId)) ||
        a.employeeId - b.employeeId ||
        a.day - b.day,
    )
    .map((c) => ({
      label: name(c.employeeId) + ' · ' + dayLabel(set.year, c.day),
      before: c.before || 'Empty',
      after: c.after || 'Empty',
    }))
  return [...codes, ...cells]
}

/** "A. Altan · 1 Jan, B. Bold · 3 Mar and 4 more" for a 409 answer. */
export function conflictSummary(
  year: number,
  conflicts: { employeeId: number; day: number }[],
  name: (employeeId: number) => string,
) {
  const shown = conflicts
    .slice(0, 3)
    .map((c) => name(c.employeeId) + ' · ' + dayLabel(year, c.day))
    .join(', ')
  const more = conflicts.length - 3
  return more > 0 ? shown + ' and ' + more + ' more' : shown
}
