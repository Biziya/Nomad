import { useState, useReducer } from 'react'
import { allowed, createHistory } from './history'

export function useHistory(role: string) {
  const [history] = useState(createHistory)
  const [, refresh] = useReducer((n) => n + 1, 0)
  return {
    hasEntries: history.hasEntries,
    clear() {
      history.clear()
      refresh()
    },
    undo: allowed(history.undo, role),
    redo: allowed(history.redo, role),
    commit<T>(
      label: string,
      before: T,
      after: T,
      save: (data: T) => boolean,
      managerOnly = false,
    ) {
      const saved = history.commit(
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
      const step = history.travel(forward, role)
      if (step) refresh()
      return step
    },
  }
}
