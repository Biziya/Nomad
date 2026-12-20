import { useEffect, useMemo, useState } from 'react'
import { api, ApiError, type ChangeSet } from '../shared/api'
import type { Notify } from '../shared/toasts'
import type { useUndo } from '../shared/useUndo'
import { displayName, type Roster } from '../team/team'
import type { DatabaseView } from './fromDatabase'
import { conflictSummary } from './pending'
import { rosterCount } from './rosterChanges'
import type { usePending } from './usePending'

const size = (set: ChangeSet) =>
  set.cells.length +
  set.codes.length +
  set.removedCodes.length +
  set.editedCodes.length +
  (set.roster ? rosterCount(set.roster) : 0)

/**
 * "Save to database": sends every unsaved edit in one request. The database
 * saves all of it or nothing. If someone else changed the same cells first,
 * those cells are marked and take their value; the other edits stay on
 * screen for the next save.
 */
export function useSave({
  unsaved,
  roster,
  notify,
  reload,
  year,
  undoStack,
}: {
  unsaved: ReturnType<typeof usePending>
  roster: Roster
  notify: Notify
  reload: (quiet?: boolean) => Promise<DatabaseView | null>
  year: number
  undoStack: ReturnType<typeof useUndo>
}) {
  const [saving, setSaving] = useState(false)
  const [conflicts, setConflicts] = useState<Set<string>>(() => new Set())
  const name = useMemo(() => {
    const names = new Map(roster.workers.map((w) => [w.id, displayName(w)]))
    return (id: string) => names.get(id) ?? 'Employee ' + id
  }, [roster])

  // Closing the tab would lose unsaved edits, so the browser asks first.
  useEffect(() => {
    if (!unsaved.count) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved.count])

  /** Resolves true once nothing is left unsaved. */
  async function save() {
    if (saving) return false
    if (!unsaved.count) return true
    setSaving(true)
    const body = unsaved.changeSet(year)
    try {
      await api.saveChanges(body)
      await reload(true)
      unsaved.clear()
      undoStack.clear()
      setConflicts(new Set())
      const count = size(body)
      notify(
        'success',
        count === 1 ? 'Your change is saved.' : count + ' changes are saved.',
        'Saved',
      )
      return true
    } catch (error) {
      const found = error instanceof ApiError ? error.conflicts : []
      const people = error instanceof ApiError ? error.people : []
      if (!found.length && !people.length) {
        notify(
          'error',
          (error as Error).message +
            ' Nothing was saved; your changes are still here.',
          'Not saved',
        )
        return false
      }
      const clashed = new Set(found.map((c) => c.employeeId + '-' + c.day))
      unsaved.dropConflicts(clashed, people.length > 0)
      // Undo would bring back an edit that clashes with theirs.
      undoStack.clear()
      setConflicts(clashed)
      const who = [...new Set(found.map((c) => c.by).filter(Boolean))]
      notify(
        'error',
        (who.length ? who.join(', ') : 'Someone else') +
          ' changed ' +
          conflictSummary(year, found, people, name) +
          ' first, so nothing was saved. ' +
          (found.length === 1 ? 'That day now shows' : 'Those days now show') +
          ' their value; your other changes are still here. Save again to keep them.',
        'Not saved',
      )
      await reload(true)
      return false
    } finally {
      setSaving(false)
    }
  }

  return {
    saving,
    /** Cells ("id-day") someone else changed first; marked in the grid. */
    conflicts,
    save,
    async refresh() {
      if (await reload(true))
        notify('success', 'Showing the latest database data.', 'Refreshed')
    },
  }
}
