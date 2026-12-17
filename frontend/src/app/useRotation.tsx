import { useState } from 'react'
import type { Entry } from '../data'
import type { Roster } from '../team/team'
import { RotationDialog } from '../schedule/RotationDialog'
import { daysIn } from '../schedule/calendar'
import {
  affectedRows,
  bounds,
  type Changes,
  type Employee,
  type Range,
} from '../schedule/range'

/**
 * Fill rotation: open() starts from the grid's selection (its people and
 * first day) or, with nothing selected, the month's first day.
 */
export function useRotation({
  roster,
  daysOf,
  year,
  cells,
  entries,
  lookup,
  rows,
  monthStart,
  range,
  apply,
}: {
  roster: Roster
  daysOf: (id: string) => string[] | undefined
  year: number
  cells: Changes
  entries: Entry[]
  lookup: Record<string, Entry>
  rows: Employee[]
  /** Day index of the month on screen's first day. */
  monthStart: number
  range: Range | null
  apply: (next: Changes, affected: Employee[], message: string) => boolean
}) {
  const [initial, setInitial] = useState<{
    ids: string[]
    start: number
  } | null>(null)
  return {
    open: () =>
      setInitial({
        ids: range ? affectedRows(rows, range).map((r) => r.id) : [],
        start: monthStart + (range ? bounds(range).left : 0),
      }),
    dialog: initial && (
      <RotationDialog
        roster={roster}
        daysOf={daysOf}
        length={daysIn(year)}
        cells={cells}
        year={year}
        entries={entries}
        lookup={lookup}
        initial={initial}
        apply={apply}
        close={() => setInitial(null)}
      />
    ),
  }
}
