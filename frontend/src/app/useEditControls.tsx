import { HistoryControls } from '../components/HistoryControls'
import { SaveButtons } from '../components/SaveButtons'
import type { useHistory } from '../shared/useHistory'
import type { Notify } from '../shared/toasts'
import type { useSaveFlow } from './SaveDialog'
import type { usePending } from './usePending'
import type { useTeamEdits } from './useTeamEdits'
import { useSaveShortcut, useUndoShortcuts } from './shortcuts'

/**
 * Undo/redo and Save/Discard: their buttons and keyboard shortcuts.
 * busy is true while a dialog or the code picker is open, which pauses them.
 */
export function useEditControls({
  guest,
  busy,
  history,
  notify,
  unsaved,
  saveFlow,
  team,
  resetView,
}: {
  guest: boolean
  busy: boolean
  history: ReturnType<typeof useHistory>
  notify: Notify
  unsaved: ReturnType<typeof usePending>
  saveFlow: ReturnType<typeof useSaveFlow>
  team: ReturnType<typeof useTeamEdits>
  /** Clears search, filters and selection after a team step is undone. */
  resetView: () => void
}) {
  const paused = guest || busy || team.busy || saveFlow.saving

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
    } else if (team.managing) team.setManaging(false)
  }
  useUndoShortcuts(guest, travel)
  useSaveShortcut(paused, () => {
    if (unsaved.count) saveFlow.open()
    else
      notify(
        'success',
        'Everything is already in the database.',
        'Nothing to save',
      )
  })

  return {
    saveButtons: (
      <SaveButtons
        count={unsaved.count}
        save={() => saveFlow.open()}
        discard={saveFlow.discard}
      />
    ),
    controls: (
      <HistoryControls
        undo={history.undo}
        redo={history.redo}
        travel={travel}
      />
    ),
  }
}
