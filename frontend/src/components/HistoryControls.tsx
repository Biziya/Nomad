import { Redo2, Undo2 } from 'lucide-react'

type Step = { label: string } | null | undefined

export function HistoryControls({
  undo,
  redo,
  travel,
}: {
  undo: Step
  redo: Step
  travel: (forward: boolean) => void
}) {
  return (
    <div className="history-controls">
      <button
        type="button"
        disabled={!undo}
        title={'Undo ' + (undo?.label ?? '') + ' (Ctrl+Z)'}
        onClick={() => travel(false)}
      >
        <Undo2 />
        Undo
      </button>
      <button
        type="button"
        disabled={!redo}
        title={'Redo ' + (redo?.label ?? '') + ' (Ctrl+Y)'}
        onClick={() => travel(true)}
      >
        <Redo2 />
        Redo
      </button>
    </div>
  )
}
