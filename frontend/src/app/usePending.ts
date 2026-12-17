import { useEffect, useMemo, useState } from 'react'
import type { DatabaseView } from './fromDatabase'
import { nothingPending, pendingCount, type Pending } from './pending'

/**
 * Unsaved edits, kept in memory only. Undo and redo store whole snapshots
 * through set(). Closing or reloading the tab warns while anything is unsaved.
 */
export function usePending(view: DatabaseView) {
  const [pending, setPending] = useState<Pending>(nothingPending)
  const base = useMemo(() => (id: string) => view.days.get(id), [view])
  const count = useMemo(() => pendingCount(pending, base), [pending, base])

  useEffect(() => {
    if (!count) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [count])

  return {
    pending,
    base,
    count,
    set(next: Pending) {
      setPending(next)
      return true
    },
    clear: () => setPending(nothingPending),
  }
}
