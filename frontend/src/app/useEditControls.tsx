import { HistoryControls } from '../components/HistoryControls'
import type { useHistory } from '../shared/useHistory'
import type { Notify } from '../shared/toasts'
import type { useTeamEdits } from './useTeamEdits'
import { useUndoShortcuts } from './shortcuts'

/**
 * Undo and redo: their buttons and keyboard shortcuts (Ctrl+Z, Ctrl+Y).
 * busy is true while a dialog, the code picker or a save is running, which pauses them.
 */
export function useEditControls({
  guest,
  busy,
  history,
  notify,
  team,
  resetView,
}: {
  guest: boolean
  busy: boolean
  history: ReturnType<typeof useHistory>
  notify: Notify
  team: ReturnType<typeof useTeamEdits>
  /** Clears search, filters and selection after a team step is undone. */
  resetView: () => void
}) {
  const paused = guest || busy || team.busy

  function travel(forward: boolean) {
    if (paused) return
    const step = history.travel(forward)
    if (!step) return
    const what = step.label.charAt(0).toUpperCase() + step.label.slice(1)
    notify(
      'success',
      what + (forward ? ' restored.' : ' undone.'),
      forward ? 'Redone' : 'Undone',
    )
    if (step.managerOnly) {
      team.refreshDirectory()
      resetView()
    }
  }
  useUndoShortcuts(guest, travel)

  return {
    travel,
    controls: (
      <HistoryControls
        undo={history.undo}
        redo={history.redo}
        travel={travel}
      />
    ),
  }
}
