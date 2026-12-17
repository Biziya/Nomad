import { useMemo, useState, type ReactNode } from 'react'
import { DatabaseZap } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Review } from '../components/Review'
import { api, ApiError, type ChangeSet } from '../shared/api'
import type { Notify } from '../shared/toasts'
import type { Roster } from '../team/team'
import type { useHistory } from '../shared/useHistory'
import { displayName } from '../team/team'
import type { usePending } from './usePending'
import {
  conflictSummary,
  nothingPending,
  reviewLines,
  saveQuestion,
  toChangeSet,
} from './pending'
import { rosterLines } from './rosterChanges'

/** Save, Discard and Refresh, plus the save dialog when it is open. */
export function useSaveFlow({
  unsaved,
  roster,
  history,
  notify,
  reset,
  reload,
  year,
}: {
  unsaved: ReturnType<typeof usePending>
  roster: Roster
  history: ReturnType<typeof useHistory>
  notify: Notify
  reset: () => void
  reload: (quiet?: boolean) => Promise<boolean>
  year: number
}): {
  saving: boolean
  /** Opens the review; then() runs after a successful save. */
  open: (then?: () => void) => void
  discard: () => void
  refresh: () => void
  dialog: ReactNode
} {
  const [saving, setSaving] = useState(false)
  const [then, setThen] = useState<(() => void) | null>(null)
  const name = useMemo(() => {
    const names = new Map(roster.workers.map((w) => [w.id, displayName(w)]))
    return (id: string) => names.get(id) ?? 'Employee ' + id
  }, [roster])
  const { pending, base, team } = unsaved
  const changes = useMemo(
    () => (saving ? toChangeSet(pending, base, year, team) : null),
    [saving, pending, base, team, year],
  )
  return {
    saving,
    open(after) {
      setThen(() => after ?? null)
      setSaving(true)
    },
    async refresh() {
      reset()
      if (await reload(true))
        notify(
          'success',
          'Showing the latest database data.' +
            (unsaved.count ? ' Your unsaved changes are kept.' : ''),
          'Refreshed',
        )
    },
    discard() {
      reset()
      if (
        history.commit('discard', unsaved.pending, nothingPending, unsaved.set)
      )
        notify('success', 'Undo brings them back.', 'Unsaved changes discarded')
    },
    dialog: changes && (
      <SaveDialog
        changes={changes}
        name={name}
        notify={notify}
        close={() => setSaving(false)}
        saved={() => {
          setSaving(false)
          // Drop the selection first: rows for unsaved new people disappear until the reload.
          reset()
          history.clear()
          unsaved.clear()
          if (then) then()
          else void reload(true)
        }}
      />
    ),
  }
}

const shown = 50

/**
 * Save: lists every unsaved change, then writes them all in one go.
 * If someone else saved the same cells first, nothing is written and the
 * user's edits stay on screen.
 */
export function SaveDialog({
  changes,
  name,
  notify,
  close,
  saved,
}: {
  changes: ChangeSet
  name: (id: string) => string
  notify: Notify
  close: () => void
  saved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const lines = useMemo(
    () => reviewLines(changes, name, rosterLines(changes.roster, name)),
    [changes, name],
  )
  const total = lines.length
  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      await api.saveChanges(changes)
      notify(
        'success',
        total + (total === 1 ? ' change is' : ' changes are') + ' saved.',
        'Saved',
      )
      saved()
    } catch (error) {
      const conflicts = error instanceof ApiError ? error.conflicts : []
      const people = error instanceof ApiError ? error.people : []
      notify(
        'error',
        conflicts.length || people.length
          ? 'Someone else changed ' +
              conflictSummary(changes.year, conflicts, people, name) +
              ' first, so nothing was saved. Refresh to see their changes; your edits stay on screen.'
          : (error as Error).message + ' Nothing was saved.',
        'Not saved',
      )
      if (conflicts.length || people.length) close()
      else setBusy(false)
    }
  }
  const more = total - shown
  return (
    <Modal
      icon={DatabaseZap}
      title={'Save ' + total + (total === 1 ? ' change' : ' changes')}
      close={() => !busy && close()}
    >
      <p className="mt-3 text-[13px]">
        {saveQuestion(total)} Check the list first.
      </p>
      <Review
        changes={lines.slice(0, shown)}
        note={more > 0 ? 'And ' + more + ' more.' : undefined}
        action={busy ? 'Saving…' : 'Yes, save to database'}
        cancel="Cancel"
        onAccept={confirm}
        onCancel={() => !busy && close()}
      />
    </Modal>
  )
}
