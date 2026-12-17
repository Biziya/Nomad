import { useEffect, useMemo, useState } from 'react'
import type { DatabaseView } from './fromDatabase'
import { nothingPending, pendingCount, type Pending } from './pending'
import { rosterChanges, rosterCount } from './rosterChanges'

/**
 * Unsaved edits, kept in memory only. Undo and redo store whole snapshots
 * through set(). Closing or reloading the tab warns while anything is unsaved.
 */
export function usePending(view: DatabaseView) {
  const [pending, setPending] = useState<Pending>(nothingPending)
  const base = useMemo(() => (id: string) => view.days.get(id), [view])
  const team = useMemo(
    () => rosterChanges(view.roster, pending.roster, pending.renames),
    [view, pending.roster, pending.renames],
  )
  const count = useMemo(
    () => pendingCount(pending, base, rosterCount(team)),
    [pending, base, team],
  )

  useEffect(() => {
    if (!count) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [count])

  return {
    pending,
    base,
    team,
    count,
    /** The team as the screen shows it: unsaved edits, or the database's. */
    roster: pending.roster ?? view.roster,
    set(next: Pending) {
      setPending(next)
      return true
    },
    clear: () => setPending(nothingPending),
  }
}
