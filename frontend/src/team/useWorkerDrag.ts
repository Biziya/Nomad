import { useState, type DragEvent } from 'react'
import type { Unit, Worker } from './team'

export function useWorkerDrag(
  enabled: boolean,
  onDrop: (worker: Worker, unit: Unit) => void,
) {
  const [worker, setWorker] = useState<Worker | null>(null)
  const [over, setOver] = useState<Unit | null>(null)
  function clear() {
    setWorker(null)
    setOver(null)
  }
  function source(person: Worker) {
    return {
      draggable: enabled,
      title: 'Drag to another team or click to edit',
      onDragStart: (e: DragEvent) => {
        if (!enabled) {
          e.preventDefault()
          return
        }
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('application/x-nomad-worker', person.id)
        setWorker(person)
      },
      onDragEnd: clear,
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
  return { source, destination, worker }
}
