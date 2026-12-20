import { useState, type DragEvent } from 'react'
import type { Unit, Worker } from './team'

export type Item =
  | { kind: 'department'; name: string }
  | { kind: 'team'; unit: Unit }
  | { kind: 'person'; worker: Worker }

export function useWorkerDrag(
  enabled: boolean,
  onDrop: (worker: Worker, unit: Unit) => void,
) {
  const [dragging, setDragging] = useState<
    Item | { kind: 'transfer'; worker: Worker } | null
  >(null)
  const worker = dragging?.kind === 'transfer' ? dragging.worker : null
  const item = dragging?.kind === 'transfer' ? null : dragging
  const [over, setOver] = useState<Unit | null>(null)
  function clear() {
    setDragging(null)
    setOver(null)
  }
  function grip(sourceItem: NonNullable<typeof dragging>) {
    return {
      draggable: enabled,
      onDragStart: (e: DragEvent) => {
        if (!enabled) return e.preventDefault()
        e.dataTransfer.effectAllowed = 'move'
        if (sourceItem.kind === 'transfer')
          e.dataTransfer.setData(
            'application/x-nomad-worker',
            sourceItem.worker.id,
          )
        else
          e.dataTransfer.setData('application/x-nomad-order', sourceItem.kind)
        setDragging(sourceItem)
      },
      onDragEnd: clear,
    }
  }
  function source(person: Worker) {
    return {
      ...grip({ kind: 'transfer', worker: person }),
      title: 'Drag to another team or click to edit',
    }
  }
  function destination(unit: Unit) {
    if (
      !enabled ||
      !worker ||
      (unit.department === worker.department && unit.name === worker.team)
    )
      return {}
    return {
      'data-destination':
        over?.name === unit.name && over.department === unit.department
          ? 'active'
          : 'available',
      onDragOver: (e: DragEvent) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (over !== unit) setOver(unit)
      },
      onDragLeave: (e: DragEvent) => {
        if (
          e.relatedTarget instanceof Node &&
          e.currentTarget.contains(e.relatedTarget)
        )
          return
        setOver(null)
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault()
        clear()
        if (e.dataTransfer.getData('application/x-nomad-worker') === worker.id)
          onDrop(worker, unit)
      },
    }
  }
  return { source, destination, worker, item, grip, clear }
}
