import { useState, type KeyboardEvent, type DragEvent } from 'react'
import {
  moveDepartment,
  moveTeam,
  moveWorkerTo,
  type Roster,
  type Unit,
  type Worker,
} from '../team/team'
import type { Item, useWorkerDrag } from '../team/useWorkerDrag'

type Drag = ReturnType<typeof useWorkerDrag>
type Edge = 'above' | 'below'
const label = (item: Item) =>
  item.kind === 'department'
    ? item.name
    : item.kind === 'team'
      ? item.unit.name
      : item.worker.id

function peers(roster: Roster, target: Item) {
  if (target.kind === 'department') return roster.departments
  if (target.kind === 'team')
    return roster.teams
      .filter((t) => t.department === target.unit.department)
      .map((t) => t.name)
  return roster.workers
    .filter(
      (w) =>
        w.department === target.worker.department &&
        w.team === target.worker.team,
    )
    .map((w) => w.id)
}

function compatible(source: Item, target: Item) {
  return (
    source.kind === target.kind &&
    !(
      source.kind === 'team' &&
      target.kind === 'team' &&
      source.unit.department !== target.unit.department
    )
  )
}

export function useArrange(
  roster: Roster,
  drag: Drag,
  apply: (next: Roster) => void,
) {
  const [line, setLine] = useState<{ key: string; edge: Edge } | null>(null)
  function place(source: Item, target: Item, index: number) {
    let next = roster
    if (source.kind === 'department')
      next = moveDepartment(roster, source.name, index)
    if (source.kind === 'team') next = moveTeam(roster, source.unit, index)
    if (source.kind === 'person' && target.kind === 'person') {
      const { department, team } = target.worker
      next = moveWorkerTo(
        roster,
        source.worker.id,
        { department, name: team },
        index,
      )
    }
    if (next !== roster) apply(next)
  }

  function handle(item: Item) {
    // Native draggable uses the Windows drag threshold and suppresses
    // click after a drag. A stationary press still opens the dialog.
    return {
      ...drag.grip(item),
      'data-move': keyOf(item),
      onDragEnd() {
        drag.clear()
        setLine(null)
      },
      onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key))
          return
        event.preventDefault()
        const siblings = peers(roster, item)
        const step = event.key === 'ArrowUp' ? -1 : 1
        const index = siblings.indexOf(label(item)) + step
        place(item, item, index)
        // A team or department handle may move to a different first row.
        const button = event.currentTarget
        const table = button.closest('table')
        const key = button.dataset.move
        requestAnimationFrame(() => {
          const moved = Array.from(
            table?.querySelectorAll<HTMLButtonElement>('[data-move]') ?? [],
          ).find((b) => b.dataset.move === key)
          moved?.focus()
        })
      },
    }
  }

  function destination(target: Item) {
    const source = drag.item
    if (!source) return {}
    const transfer =
      source.kind === 'person' &&
      target.kind === 'team' &&
      (source.worker.team !== target.unit.name ||
        source.worker.department !== target.unit.department)
    if (!transfer && !compatible(source, target)) return {}
    if (keyOf(source) === keyOf(target)) return {}
    const key = keyOf(target)

    // The next team's label is at its top. Dropping there should
    // move past that team even when the pointer is on its first row.
    function placement(event: DragEvent): Edge {
      if (transfer) return 'below'
      if (source?.kind !== 'team') return edge(event)
      const list = peers(roster, target)
      return list.indexOf(label(source)) < list.indexOf(label(target))
        ? 'below'
        : 'above'
    }
    return {
      'data-placement': line?.key === key ? line.edge : undefined,
      onDragOver(e: DragEvent) {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'move'
        const side = placement(e)
        if (line?.key !== key || line.edge !== side)
          setLine({ key, edge: side })
      },
      onDragLeave(e: DragEvent) {
        if (!(
          e.relatedTarget instanceof Node &&
          e.currentTarget.contains(e.relatedTarget)
        ))
          setLine(null)
      },
      onDrop(e: DragEvent) {
        e.preventDefault()
        e.stopPropagation()
        drag.clear()
        setLine(null)
        if (transfer && source.kind === 'person' && target.kind === 'team') {
          const { unit } = target
          const count = roster.workers.filter(
            (w) => w.department === unit.department && w.team === unit.name,
          ).length
          const next = moveWorkerTo(roster, source.worker.id, unit, count)
          if (next !== roster) apply(next)
          return
        }
        const list = peers(roster, target).filter((id) => id !== label(source))
        const at = list.indexOf(label(target))
        if (at >= 0)
          place(source, target, at + Number(placement(e) === 'below'))
      },
    }
  }
  function row(unit: Unit, worker?: Worker) {
    if (!worker || drag.item?.kind === 'team')
      return destination({ kind: 'team', unit })
    return destination({ kind: 'person', worker })
  }
  return { handle, destination, row }
}

function edge(e: DragEvent): Edge {
  const rect = e.currentTarget.getBoundingClientRect()
  return e.clientY < rect.top + rect.height / 2 ? 'above' : 'below'
}

function keyOf(item: Item) {
  return JSON.stringify([
    item.kind,
    item.kind === 'team' && item.unit.department,
    label(item),
  ])
}
