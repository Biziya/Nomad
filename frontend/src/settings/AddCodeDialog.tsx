import type { Entry } from '../data'
import { Modal } from '../components/Modal'
import { CodeForm } from './CodeForm'
import { codeProblem } from './codeEdits'

/** Add code: a new code with its colour and Mongolian and English descriptions. */
export function AddCodeDialog({
  taken,
  add,
  onSave,
}: {
  /** Codes already shown or saved. */
  taken: string[]
  add: (v: boolean) => void
  onSave: (item: Entry) => boolean
}) {
  return (
    <Modal title="Add code" close={() => add(false)}>
      <CodeForm
        submit="Add code"
        problem={(code) => codeProblem(code, taken)}
        onSave={(item) => onSave(item) && add(false)}
      />
    </Modal>
  )
}
