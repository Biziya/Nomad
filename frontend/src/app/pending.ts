import type { ChangeSet, RosterChangeSet } from '../shared/api'
import type { Entry } from '../data'
import type { Change } from '../components/Review'
import type { Roster } from '../team/team'
import type { RenameRecord } from './rosterChanges'

/**
 * Unsaved edits: cells keyed "workerId-dayIndex", codes added or deleted since
 * the last save, and the edited team (null = unchanged) with its renames.
 */
export type Pending = {
  cells: Record<string, string>
  codes: Entry[]
  removedCodes: string[]
  roster: Roster | null
  renames: RenameRecord[]
}

export const nothingPending: Pending = {
  cells: {},
  codes: [],
  removedCodes: [],
  roster: null,
  renames: [],
}

/** Saved people have the database's numeric id; people added on screen don't. */
export const isSaved = (id: string) => /^\d+$/.test(id)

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
    team
  )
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

const personOf = (c: { employeeId: number; newKey?: string }) =>
  c.newKey ?? String(c.employeeId)

/** The review list: new codes, then team changes, then cells by person and date. */
export function reviewLines(
  set: ChangeSet,
  name: (id: string) => string,
  team: Change[] = [],
): Change[] {
  const codes = [
    ...set.codes.map((c) => ({
      label: 'New code ' + c.code,
      after: c.nameEn + ' · ' + c.nameMn + ' · ' + c.color,
    })),
    ...set.removedCodes.map((code) => ({ label: 'Delete code', after: code })),
  ]
  const cells = [...set.cells]
    .sort(
      (a, b) =>
        name(personOf(a)).localeCompare(name(personOf(b))) ||
        personOf(a).localeCompare(personOf(b)) ||
        a.day - b.day,
    )
    .map((c) => ({
      label: name(personOf(c)) + ' · ' + dayLabel(set.year, c.day),
      before: c.before || 'Empty',
      after: c.after || 'Empty',
    }))
  return [...codes, ...team, ...cells]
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

/** What a screen reader says for the Save button: how many changes wait. */
export const saveLabel = (count: number) =>
  'Save to database, ' +
  (count > 0
    ? count + (count === 1 ? ' unsaved change' : ' unsaved changes')
    : 'nothing to save')

/** The review window's opening line. */
export const saveQuestion = (count: number) =>
  'You are about to save ' +
  count +
  (count === 1 ? ' change' : ' changes') +
  ' to the database. Everything is saved together, or nothing is.'
