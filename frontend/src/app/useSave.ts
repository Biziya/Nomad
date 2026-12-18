import { useEffect, useMemo, useRef, useState } from 'react'
import { api, ApiError, type ChangeSet } from '../shared/api'
import type { Notify } from '../shared/toasts'
import { displayName, type Roster } from '../team/team'
import type { DatabaseView } from './fromDatabase'
import { conflictSummary } from './pending'
import { rosterCount } from './rosterChanges'
import type { usePending } from './usePending'
import type { useHistory } from '../shared/useHistory'

const size = (set: ChangeSet) =>
  set.cells.length +
  set.codes.length +
  set.removedCodes.length +
  (set.roster ? rosterCount(set.roster) : 0)

/**
 * Saves every edit in the background, one save at a time and in order:
 * edits made while a save runs go in the next one. A saved edit shows
 * "Saved · Undo". If someone else changed the same cells first, nothing is
 * written: those cells are marked, the message says who changed them, and
 * the screen reloads their values.
 */
export function useAutosave({
  unsaved,
  roster,
  notify,
  reload,
  year,
  history,
  undo,
}: {
  unsaved: ReturnType<typeof usePending>
  roster: Roster
  notify: Notify
  reload: (quiet?: boolean) => Promise<DatabaseView | null>
  year: number
  history: ReturnType<typeof useHistory>
  /** Undoes the newest step, for the toast's Undo button. */
  undo: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [conflicts, setConflicts] = useState<Set<string>>(() => new Set())
  const undoRef = useRef(undo)
  undoRef.current = undo
  const name = useMemo(() => {
    const names = new Map(roster.workers.map((w) => [w.id, displayName(w)]))
    return (id: string) => names.get(id) ?? 'Employee ' + id
  }, [roster])

  async function save() {
    setSaving(true)
    const sent = unsaved.current()
    const body = unsaved.changeSet(year)
    try {
      await api.saveChanges(body)
      unsaved.settle(sent, body, await reload(true))
      setConflicts(new Set())
      const count = size(body)
      notify(
        'success',
        count === 1 ? 'Your change is saved.' : count + ' changes are saved.',
        'Saved',
        { label: 'Undo', run: () => undoRef.current() },
      )
    } catch (error) {
      const found = error instanceof ApiError ? error.conflicts : []
      const people = error instanceof ApiError ? error.people : []
      unsaved.drop(sent)
      // Undo would now replay an edit that never landed, over someone else's.
      history.clear()
      if (found.length || people.length) {
        setConflicts(new Set(found.map((c) => c.employeeId + '-' + c.day)))
        const who = [...new Set(found.map((c) => c.by).filter(Boolean))]
        notify(
          'error',
          (who.length ? who.join(', ') : 'Someone else') +
            ' changed ' +
            conflictSummary(year, found, people, name) +
            ' first, so your change was not saved. The screen now shows theirs, and undo starts again from here.',
          'Not saved',
        )
      } else
        notify(
          'error',
          (error as Error).message + ' Your change was taken back.',
          'Not saved',
        )
      await reload(true)
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    if (!saving && unsaved.count) void save()
    // save() reads the latest pending edits itself.
  }, [unsaved.pending, unsaved.count, saving])

  return {
    /** True while a save runs or edits wait for one. */
    saving: saving || unsaved.count > 0,
    /** Cells ("id-day") someone else changed first; marked in the grid. */
    conflicts,
    async refresh() {
      if (await reload(true))
        notify('success', 'Showing the latest database data.', 'Refreshed')
    },
  }
}
