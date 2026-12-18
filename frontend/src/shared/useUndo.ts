import { useState, useReducer } from 'react'
import { allowed, createUndoStack } from './undoStack'

export function useUndo(role: string) {
  const [undoStack] = useState(createUndoStack)
  const [, refresh] = useReducer((n) => n + 1, 0)
  return {
    hasEntries: undoStack.hasEntries,
    clear() {
      undoStack.clear()
      refresh()
    },
    undo: allowed(undoStack.undo, role),
    redo: allowed(undoStack.redo, role),
    commit<T>(
      label: string,
      before: T,
      after: T,
      save: (data: T) => boolean,
      managerOnly = false,
    ) {
      const saved = undoStack.commit(
        label,
        before,
        after,
        save,
        managerOnly,
        role,
      )
      if (saved) refresh()
      return saved
    },
    travel(forward: boolean) {
      const step = undoStack.travel(forward, role)
      if (step) refresh()
      return step
    },
  }
}
