import { GripVertical } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import {
  moveDepartment,
  moveTeam,
  moveWorkerTo,
  type Roster,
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
    const name = item.kind === 'person' ? item.worker.givenName : label(item)
    return (
      <button
        type="button"
        aria-label={'Move ' + item.kind + ' ' + name}
        title="Drag or use Alt + ↑ / ↓"
        className="cursor-grab p-0 text-primary active:cursor-grabbing"
        {...drag.grip(item)}
        onDragEnd={() => {
          drag.clear()
          setLine(null)
        }}
        onKeyDown={(event) => {
          if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key))
            return
          event.preventDefault()
          // Empty groups have no rows or handles. Skip them in keyboard navigation.
          const siblings = peers(roster, item)
          const step = event.key === 'ArrowUp' ? -1 : 1
          let index = siblings.indexOf(label(item)) + step
          if (item.kind !== 'person') {
            const visible = new Set(
              roster.workers
                .filter(
                  (w) =>
                    item.kind === 'department' ||
                    w.department === item.unit.department,
                )
                .map((w) =>
                  item.kind === 'department' ? w.department : w.team,
                ),
            )
            while (
              index >= 0 &&
              index < siblings.length &&
              !visible.has(siblings[index])
            )
              index += step
          }
          place(item, item, index)
          // A team or department handle may move to a different first row.
          const button = event.currentTarget
          const table = button.closest('table')
          const key = button.dataset.grip
          requestAnimationFrame(() => {
            const moved = Array.from(
              table?.querySelectorAll<HTMLButtonElement>('[data-grip]') ?? [],
            ).find((b) => b.dataset.grip === key)
            moved?.focus()
          })
        }}
        data-grip={keyOf(item)}
      >
        <GripVertical size={16} />
      </button>
    )
  }

  function destination(target: Item) {
    const source = drag.item
    if (!source || !compatible(source, target)) return {}
    const key = keyOf(target)

    return {
      'data-placement': line?.key === key ? line.edge : undefined,
      onDragOver(e: DragEvent) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        const side = edge(e)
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
        drag.clear()
        setLine(null)
        const list = peers(roster, target).filter((id) => id !== label(source))
        const at = list.indexOf(label(target))
        if (at >= 0) place(source, target, at + Number(edge(e) === 'below'))
      },
    }
  }
  return { handle, destination }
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
