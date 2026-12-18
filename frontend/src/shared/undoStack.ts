type Step = {
  label: string
  managerOnly: boolean
  undo: () => boolean
  redo: () => boolean
}
export function allowed(step: Step | undefined, role: string) {
  return role !== 'Guest' && (!step?.managerOnly || role === 'Manager')
    ? step
    : undefined
}
export function createUndoStack() {
  const past: Step[] = []
  const future: Step[] = []
  return {
    get hasEntries() {
      return past.length + future.length > 0
    },
    clear() {
      past.length = 0
      future.length = 0
    },
    get undo() {
      return past.at(-1)
    },
    get redo() {
      return future.at(-1)
    },
    commit<T>(
      label: string,
      before: T,
      after: T,
      save: (data: T) => boolean,
      managerOnly: boolean,
      role: string,
    ) {
      const step = {
        label,
        managerOnly,
        undo: () => save(before),
        redo: () => save(after),
      }
      if (!allowed(step, role) || !save(after)) return false
      past.push(step)
      if (past.length > 100) past.shift()
      future.length = 0
      return true
    },
    travel(forward: boolean, role: string) {
      const from = forward ? future : past
      const to = forward ? past : future
      const step = allowed(from.at(-1), role)
      if (!step || !(forward ? step.redo() : step.undo())) return
      from.pop()
      to.push(step)
      return step
    },
  }
}
