import { Pencil } from 'lucide-react'
import type { Entry } from '../data'
import { Modal } from '../components/Modal'
import { CodeForm } from './CodeForm'
import { codeProblem, inUse, usageText, type Use } from './codeEdits'

/**
 * Edit code: the same form as Add code. A code in use keeps its name (see
 * codeEdits); its descriptions and colour can still change.
 */
export function EditCodeDialog({
  item,
  taken,
  use,
  close,
  onSave,
}: {
  item: Entry
  taken: string[]
  use: Use
  close: () => void
  onSave: (item: Entry) => void
}) {
  return (
    <Modal icon={Pencil} title={'Edit code ' + item.code} close={close}>
      {inUse(use) && (
        <p className="text-[13px] text-muted">
          {usageText(item.code, use)}, so only Утга, Description and colour can
          change.
        </p>
      )}
      <CodeForm
        initial={item}
        submit="Save"
        problem={(code) => codeProblem(code, taken, item.code, use)}
        onSave={(next) => {
          onSave(next)
          close()
        }}
        onCancel={close}
      />
    </Modal>
  )
}
