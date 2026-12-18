import { UndoRedoButtons } from '../components/UndoRedoButtons'
import type { useUndo } from '../shared/useUndo'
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
  undoStack,
  notify,
  team,
  resetView,
}: {
  guest: boolean
  busy: boolean
  undoStack: ReturnType<typeof useUndo>
  notify: Notify
  team: ReturnType<typeof useTeamEdits>
  /** Clears search, filters and selection after a team step is undone. */
  resetView: () => void
}) {
  const paused = guest || busy || team.busy

  function travel(forward: boolean) {
    if (paused) return
    const step = undoStack.travel(forward)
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
      <UndoRedoButtons
        undo={undoStack.undo}
        redo={undoStack.redo}
        travel={travel}
      />
    ),
  }
}
