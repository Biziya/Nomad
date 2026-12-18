import type { useWorkerDrag } from './useWorkerDrag'
import { displayName, type Unit } from './team'

/** While a worker is dragged: the teams they can be dropped on. */
export function DropList({
  drag,
  teams,
}: {
  drag: ReturnType<typeof useWorkerDrag>
  teams: Unit[]
}) {
  if (!drag.worker) return null
  return (
    <aside className="drop-list fixed right-[20px] top-[90px] z-9 max-h-[70vh] w-[min(300px,90vw)] flex-col items-stretch justify-start gap-[6px] rounded-[12px] border border-solid border-line bg-surface p-[14px] text-[13px] wrap-anywhere shadow-[0_6px_26px_#102e4930]">
      <strong>Move {displayName(drag.worker)} to</strong>
      {teams.map((unit) => (
        <div key={JSON.stringify(unit)} {...drag.destination(unit)}>
          {unit.department} / {unit.name}
        </div>
      ))}
    </aside>
  )
}
