import { useMemo, useRef, useState } from 'react'
import type { ChangeSet } from '../shared/api'
import type { useHistory } from '../shared/useHistory'
import type { DatabaseView } from './fromDatabase'
import {
  nothingPending,
  pendingCount,
  toChangeSet,
  withoutConflicts,
  type Pending,
} from './pending'
import { rosterChanges, rosterCount } from './rosterChanges'

/**
 * Edits not saved yet. Each edit shows at once and waits here until
 * "Save to database" sends them all. Undo and redo swap whole snapshots of
 * this list, so they only cover edits that are not saved yet.
 */
export function usePending(
  view: DatabaseView,
  history: ReturnType<typeof useHistory>,
) {
  const [pending, setPending] = useState<Pending>(nothingPending)
  // Event handlers read the latest edits before React re-renders.
  const current = useRef(pending)
  const base = useMemo(() => (id: string) => view.days.get(id), [view])
  const team = useMemo(
    () => rosterChanges(view.roster, pending.roster, pending.renames),
    [view, pending.roster, pending.renames],
  )
  const count = useMemo(
    () => pendingCount(pending, base, rosterCount(team)),
    [pending, base, team],
  )

  function set(next: Pending) {
    current.current = next
    setPending(next)
  }

  return {
    pending,
    base,
    team,
    count,
    /** The team as the screen shows it: unsaved edits, or the database's. */
    roster: pending.roster ?? view.roster,
    /** The POST /api/changes body for every unsaved edit. */
    changeSet(year: number): ChangeSet {
      const now = current.current
      return toChangeSet(
        now,
        base,
        year,
        rosterChanges(view.roster, now.roster, now.renames),
      )
    },
    /** Records an edit as one undo step and shows it at once. */
    commit(label: string, next: Pending, managerOnly = false) {
      return history.commit(
        label,
        current.current,
        next,
        (snapshot) => {
          set(snapshot)
          return true
        },
        managerOnly,
      )
    },
    /** After a refused save; every other edit stays for the next save. */
    dropConflicts: (cells: Set<string>, people: boolean) =>
      set(withoutConflicts(current.current, cells, people)),
    clear: () => set(nothingPending),
  }
}
