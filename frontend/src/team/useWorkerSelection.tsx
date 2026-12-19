import { useState } from 'react'
import { ArrowRightLeft, Trash2 } from 'lucide-react'
import { Modal } from '../components/Modal'
import { Review } from '../components/Review'
import { SelectionBar } from './SelectionBar'
import { TeamPicker } from './TeamPicker'
import { moveWorkers, nameList, removeWorkers, unitLabel } from './bulk'
import type { Roster, Unit } from './team'

type Ask = { kind: 'move'; unit: Unit } | { kind: 'remove' }

/**
 * Ticked workers on the People & teams page, the bar above the list
 * (Move to department / team, Remove, Clear) and one review for each action.
 * Each action is one undo step and waits for Save to database.
 */
export function useWorkerSelection(
  roster: Roster,
  update: (next: Roster, message: string) => boolean,
) {
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [unit, setUnit] = useState<Unit | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [problem, setProblem] = useState('')
  // People who left the roster (an undo, a save) drop out of the selection.
  const ids = roster.workers.filter((w) => ticked.has(w.id)).map((w) => w.id)
  const people = roster.workers.filter((w) => ticked.has(w.id))

  function set(next: string[], on: boolean) {
    setTicked((old) => {
      const copy = new Set(old)
      for (const id of next) {
        if (on) copy.add(id)
        else copy.delete(id)
      }
      return copy
    })
  }
  const clear = () => {
    setTicked(new Set())
    setProblem('')
  }

  function accept() {
    if (!ask) return
    try {
      const done =
        ask.kind === 'move'
          ? update(moveWorkers(roster, ids, ask.unit), moved(ids.length, ask.unit))
          : update(removeWorkers(roster, ids), removed(ids.length))
      if (done) clear()
      setAsk(null)
    } catch (e) {
      setProblem((e as Error).message)
      setAsk(null)
    }
  }

  const bar = (
    <>
      <SelectionBar
        count={ids.length}
        clear={clear}
        hint="Tick people to move them to another team or remove them."
      >
        <span className="text-[13px] text-muted">Move to</span>
        <TeamPicker roster={roster} value={unit} onChange={setUnit} />
        <button
          type="button"
          className="control"
          disabled={!unit}
          onClick={() => unit && setAsk({ kind: 'move', unit })}
        >
          <ArrowRightLeft /> Move
        </button>
        <button
          type="button"
          className="control danger-action"
          onClick={() => setAsk({ kind: 'remove' })}
        >
          <Trash2 /> Remove
        </button>
      </SelectionBar>
      {problem && <p role="alert">{problem}</p>}
    </>
  )

  const dialog = ask && (
    <Modal
      icon={ask.kind === 'move' ? ArrowRightLeft : Trash2}
      title={
        ask.kind === 'move'
          ? 'Move ' + count(ids.length) + '?'
          : 'Remove ' + count(ids.length) + '?'
      }
      close={() => setAsk(null)}
    >
      <Review
        changes={[
          { label: 'People', after: nameList(people) },
          ...(ask.kind === 'move'
            ? [{ label: 'To', after: unitLabel(ask.unit) }]
            : []),
        ]}
        note={
          ask.kind === 'move'
            ? 'Their shifts stay the same.'
            : 'Their past schedule stays. After saving, Removed people can bring them back.'
        }
        action={ask.kind === 'move' ? 'Move' : 'Remove'}
        danger={ask.kind === 'remove'}
        onCancel={() => setAsk(null)}
        onAccept={accept}
      />
    </Modal>
  )

  return { ticked, set, clear, bar, dialog }
}

const count = (n: number) => (n === 1 ? '1 person' : n + ' people')
const moved = (n: number, unit: Unit) =>
  count(n) + ' moved to ' + unitLabel(unit) + '.'
const removed = (n: number) => count(n) + ' removed.'
