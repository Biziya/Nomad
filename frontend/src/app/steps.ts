import type { Entry } from '../data'
import type { Roster } from '../team/team'
import type { Pending } from './pending'
import type { RenameRecord } from './rosterChanges'

/**
 * One undoable edit, kept as what it changed rather than as a snapshot, so
 * undo and redo still work after the edit has been saved and the screen
 * reloaded: each becomes a new change on top of what the database holds now.
 */
export type Step = {
  cells: { key: string; before: string; after: string }[]
  addedCodes: Entry[]
  removedCodes: Entry[]
  roster?: { before: Roster; after: Roster; renames: RenameRecord[] }
}

type Base = (workerId: string) => readonly string[] | undefined

function cellValue(pending: Pending, base: Base, key: string) {
  if (key in pending.cells) return pending.cells[key]
  const cut = key.lastIndexOf('-')
  return base(key.slice(0, cut))?.[Number(key.slice(cut + 1))] ?? ''
}

/** What an edit changed: from the pending state before it to the one after it. */
export function stepOf(
  before: Pending,
  after: Pending,
  base: Base,
  saved: Roster,
  entries: Entry[],
): Step {
  const keys = new Set([
    ...Object.keys(before.cells),
    ...Object.keys(after.cells),
  ])
  const cells = [...keys].flatMap((key) => {
    const was = cellValue(before, base, key)
    const now = cellValue(after, base, key)
    return was === now ? [] : [{ key, before: was, after: now }]
  })
  const had = new Set(before.codes.map((c) => c.code))
  const gone = new Set(before.removedCodes)
  const roster =
    after.roster !== before.roster && after.roster
      ? {
          before: before.roster ?? saved,
          after: after.roster,
          renames: after.renames.slice(before.renames.length),
        }
      : undefined
  return {
    cells,
    addedCodes: after.codes.filter((c) => !had.has(c.code)),
    removedCodes: after.removedCodes
      .filter((code) => !gone.has(code))
      .flatMap((code) => entries.filter((e) => e.code === code)),
    ...(roster && { roster }),
  }
}

/** The same renames undone: newest first, each from its new name back. */
export const reverseRenames = (renames: RenameRecord[]) =>
  [...renames].reverse().map((r) => ({ ...r, from: r.to, to: r.from }))

/** A roster with people added on screen given the ids the database gave them. */
export function withSavedIds(roster: Roster, ids: Map<string, string>): Roster {
  return {
    ...roster,
    workers: roster.workers.map((w) =>
      ids.has(w.id) ? { ...w, id: ids.get(w.id)! } : w,
    ),
  }
}

function addCode(pending: Pending, entry: Entry): Pending {
  return pending.removedCodes.includes(entry.code)
    ? {
        ...pending,
        removedCodes: pending.removedCodes.filter((c) => c !== entry.code),
      }
    : { ...pending, codes: [...pending.codes, entry] }
}

function dropCode(pending: Pending, code: string): Pending {
  return pending.codes.some((c) => c.code === code)
    ? { ...pending, codes: pending.codes.filter((c) => c.code !== code) }
    : { ...pending, removedCodes: [...pending.removedCodes, code] }
}

/**
 * The pending state after undoing or redoing a step on top of the current
 * one. ids maps the temporary ids of people added on screen to their saved ids.
 */
export function applyStep(
  pending: Pending,
  step: Step,
  direction: 'undo' | 'redo',
  ids: Map<string, string>,
): Pending {
  const undo = direction === 'undo'
  const savedKey = (key: string) => {
    const cut = key.lastIndexOf('-')
    const id = key.slice(0, cut)
    return (ids.get(id) ?? id) + key.slice(cut)
  }
  let next: Pending = {
    ...pending,
    cells: {
      ...pending.cells,
      ...Object.fromEntries(
        step.cells.map((c) => [savedKey(c.key), undo ? c.before : c.after]),
      ),
    },
  }
  for (const entry of step.addedCodes)
    next = undo ? dropCode(next, entry.code) : addCode(next, entry)
  for (const entry of step.removedCodes)
    next = undo ? addCode(next, entry) : dropCode(next, entry.code)
  if (step.roster) {
    const { before, after, renames } = step.roster
    next = {
      ...next,
      roster: withSavedIds(undo ? before : after, ids),
      renames: [...next.renames, ...(undo ? reverseRenames(renames) : renames)],
    }
  }
  return next
}
