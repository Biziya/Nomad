import { useState } from 'react'
import type { Entry } from '../data'
import type { Roster } from '../team/team'
import { RotationDialog } from '../schedule/RotationDialog'
import { RosterFillDialog } from '../schedule/RosterFillDialog'
import { WentToSiteDialog } from '../schedule/WentToSiteDialog'
import { daysIn } from '../schedule/calendar'
import {
  affectedRows,
  bounds,
  type Changes,
  type Employee,
  type Range,
} from '../schedule/range'

type Mode = 'rotation' | 'rosters' | 'went'

/**
 * Fill rotation, Fill from rosters and Went to site: each starts from the
 * grid's selection (its people and first day) or, with nothing selected,
 * the month's first day.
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
  /** Saves cells as unsaved changes; with team, the team changes in the same step. */
  apply: (
    next: Changes,
    affected: Employee[],
    message: string,
    team?: Roster,
  ) => boolean
}) {
  const [initial, setInitial] = useState<{
    ids: string[]
    start: number
    mode: Mode
  } | null>(null)
  const open = (mode: Mode) =>
    setInitial({
      ids: range ? affectedRows(rows, range).map((r) => r.id) : [],
      start: monthStart + (range ? bounds(range).left : 0),
      mode,
    })
  const close = () => setInitial(null)
  const shared = {
    roster,
    daysOf,
    length: daysIn(year),
    cells,
    year,
    lookup,
    close,
  }
  return {
    open: () => open('rotation'),
    /** Fill from each person's own roster (14/14 or 5/4). */
    openRosters: () => open('rosters'),
    /** The selected person went to site on the selected day. */
    openWent: () => open('went'),
    dialog:
      initial?.mode === 'went' ? (
        <WentToSiteDialog
          {...shared}
          pick={
            initial.ids.length === 1
              ? { id: initial.ids[0], day: initial.start }
              : null
          }
          apply={apply}
        />
      ) : initial?.mode === 'rosters' ? (
        <RosterFillDialog {...shared} initial={initial} apply={apply} />
      ) : (
        initial && (
          <RotationDialog
            {...shared}
            entries={entries}
            initial={initial}
            apply={apply}
          />
        )
      ),
  }
}
