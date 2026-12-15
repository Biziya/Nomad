import { useState } from 'react'

type Step = {
  label: string
  managerOnly: boolean
  undo: () => boolean
  redo: () => boolean
}

export function useHistory(manager: boolean, guest: boolean) {
  const [past, setPast] = useState<Step[]>([])
  const [future, setFuture] = useState<Step[]>([])
  function commit<T>(
    label: string,
    before: T,
    after: T,
    save: (data: T) => boolean,
    managerOnly = false,
  ) {
    if (guest || (managerOnly && !manager) || !save(after)) return false
    const step = {
      label,
      managerOnly,
      undo: () => save(before),
      redo: () => save(after),
    }
    setPast([...past.slice(-99), step])
    setFuture([])
    return true
  }
  const allowed = (step?: Step) =>
    !guest && step && (!step.managerOnly || manager) ? step : undefined
  const undo = allowed(past.at(-1))
  const redo = allowed(future.at(-1))
  function travel(forward: boolean) {
    const step = forward ? redo : undo
    if (!step || !(forward ? step.redo() : step.undo())) return
    setPast(forward ? [...past, step] : past.slice(0, -1))
    setFuture(forward ? future.slice(0, -1) : [...future, step])
    return step
  }
  return { commit, travel, undo, redo }
}
