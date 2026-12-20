import type { ChangeSet, RosterChangeSet } from '../shared/api'
import type { Entry } from '../data'
import type { Roster } from '../team/team'
import type { RenameRecord } from './rosterChanges'

/**
 * Unsaved edits: cells keyed "workerId-dayIndex", codes added, edited or deleted since
 * the last save, and the edited team (null = unchanged) with its renames.
 */
export type Pending = {
  cells: Record<string, string>
  codes: Entry[]
  removedCodes: string[]
  /** Saved codes edited on Settings, keyed by their saved code. */
  editedCodes: Record<string, Entry>
  roster: Roster | null
  renames: RenameRecord[]
}

export const nothingPending: Pending = {
  cells: {},
  codes: [],
  removedCodes: [],
  editedCodes: {},
  roster: null,
  renames: [],
}

/** Saved people have the database's numeric id; people added on screen don't. */
const isSaved = (id: string) => /^\d+$/.test(id)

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

export function pendingCount(pending: Pending, base: Base, team: number) {
  return (
    changedCells(pending.cells, base).length +
    pending.codes.length +
    pending.removedCodes.length +
    Object.keys(pending.editedCodes).length +
    team
  )
}

/**
 * After a refused save: drops the cells someone else changed first. If
 * people clashed, the team edits go too, with cells of people added on
 * screen (they would name people the save no longer adds).
 */
export function withoutConflicts(
  pending: Pending,
  cells: Set<string>,
  people: boolean,
): Pending {
  const keep = ([key]: [string, string]) =>
    !cells.has(key) && (!people || isSaved(key.slice(0, key.lastIndexOf('-'))))
  return {
    ...pending,
    cells: Object.fromEntries(Object.entries(pending.cells).filter(keep)),
    ...(people ? { roster: null, renames: [] } : {}),
  }
}

/** The body of POST /api/changes. */
export function toChangeSet(
  pending: Pending,
  base: Base,
  year: number,
  roster: RosterChangeSet,
): ChangeSet {
  // A removed person's unsaved cells go with them.
  const gone = new Set(roster.removedEmployees.map((r) => String(r.id)))
  return {
    year,
    roster,
    removedCodes: pending.removedCodes,
    editedCodes: Object.entries(pending.editedCodes).map(([code, e]) => ({
      code,
      newCode: e.code,
      nameMn: e.mn,
      nameEn: e.en,
      color: e.color,
    })),
    cells: changedCells(pending.cells, base)
      .filter((c) => !gone.has(c.id))
      .map((c) => ({
        ...(isSaved(c.id)
          ? { employeeId: Number(c.id) }
          : { employeeId: 0, newKey: c.id }),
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

/** "B. Bold, A. Altan · 1 Jan and 4 more" for a 409 answer: people first, then cells. */
export function conflictSummary(
  year: number,
  conflicts: { employeeId: number; day: number }[],
  people: number[],
  name: (id: string) => string,
) {
  const items = [
    ...people.map((id) => name(String(id))),
    ...conflicts.map(
      (c) => name(String(c.employeeId)) + ' · ' + dayLabel(year, c.day),
    ),
  ]
  const shown = items.slice(0, 3).join(', ')
  const more = items.length - 3
  return more > 0 ? shown + ' and ' + more + ' more' : shown
}

/** How many days on screen show this code, unsaved edits included. */
export function codeUses(
  code: string,
  days: Map<string, readonly string[]>,
  cells: Record<string, string>,
) {
  let uses = 0
  for (const [id, row] of days)
    row.forEach((value, day) => {
      if ((cells[id + '-' + day] ?? value) === code) uses++
    })
  for (const [key, value] of Object.entries(cells)) {
    const id = key.slice(0, key.lastIndexOf('-'))
    if (value === code && !days.has(id)) uses++
  }
  return uses
}
