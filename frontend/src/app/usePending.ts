import { useMemo, useRef, useState } from 'react'
import type { ChangeSet } from '../shared/api'
import type { useHistory } from '../shared/useHistory'
import type { DatabaseView } from './fromDatabase'
import {
  nothingPending,
  pendingCount,
  toChangeSet,
  type Pending,
} from './pending'
import { rosterChanges, rosterCount } from './rosterChanges'
import { applyStep, stepOf, withSavedIds } from './steps'

/**
 * Edits on their way to the database. Each edit is shown at once, saved in
 * the background (useAutosave), then settled: what was saved leaves this
 * list because the reloaded data now holds it. Undo and redo replay a step
 * on top of whatever is current, so they work after the save too.
 */
export function usePending(
  view: DatabaseView,
  history: ReturnType<typeof useHistory>,
) {
  const [pending, setPending] = useState<Pending>(nothingPending)
  const current = useRef(pending)
  // Temporary ids of people added on screen, mapped to the ids the database gave them.
  const ids = useRef(new Map<string, string>())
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

  /** Takes out what a finished (or failed) save sent; later edits stay. */
  function without(sent: Pending, saved: Map<string, string>): Pending {
    const now = current.current
    const savedKey = (key: string) => {
      const cut = key.lastIndexOf('-')
      const id = key.slice(0, cut)
      return (saved.get(id) ?? id) + key.slice(cut)
    }
    const sentCodes = new Set(sent.codes.map((c) => c.code))
    const sameRoster = now.roster === sent.roster
    return {
      cells: Object.fromEntries(
        Object.entries(now.cells)
          .filter(([key, value]) => sent.cells[key] !== value)
          .map(([key, value]) => [savedKey(key), value]),
      ),
      codes: now.codes.filter((c) => !sentCodes.has(c.code)),
      removedCodes: now.removedCodes.filter(
        (c) => !sent.removedCodes.includes(c),
      ),
      roster:
        sameRoster || !now.roster ? null : withSavedIds(now.roster, saved),
      renames: sameRoster ? [] : now.renames.slice(sent.renames.length),
    }
  }

  return {
    pending,
    base,
    team,
    count,
    /** The team as the screen shows it: edits on their way, or the database's. */
    roster: pending.roster ?? view.roster,
    current: () => current.current,
    /** The POST /api/changes body for what is pending right now. */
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
      const before = current.current
      const entries = [...view.entries, ...before.codes]
      const step = stepOf(before, next, base, view.roster, entries)
      let first = true
      return history.commit(
        label,
        'undo' as const,
        'redo' as const,
        (direction) => {
          set(
            first
              ? next
              : applyStep(current.current, step, direction, ids.current),
          )
          first = false
          return true
        },
        managerOnly,
      )
    },
    /**
     * After a save: drops what was sent, which the fresh data now holds, and
     * learns the ids of people it added (by register number).
     */
    settle(sent: Pending, body: ChangeSet, fresh: DatabaseView | null) {
      const saved = new Map<string, string>()
      for (const person of body.roster?.newEmployees ?? []) {
        const found = fresh?.roster.workers.find(
          (w) => w.register === person.values.registerNo,
        )
        if (found) saved.set(person.key, found.id)
      }
      for (const [key, id] of saved) ids.current.set(key, id)
      set(without(sent, saved))
    },
    /** After a failed save: the edits that were sent are taken back. */
    drop: (sent: Pending) => set(without(sent, new Map())),
    clear: () => set(nothingPending),
  }
}
