import { useState } from 'react'
import type { Entry } from '../data'
import { useWorkspace } from '../app/workspace'
import { CodeList } from '../settings/CodeList'
import { AddCodeDialog } from '../settings/AddCodeDialog'
import { EditCodeDialog } from '../settings/EditCodeDialog'
import { DeleteCodesDialog } from '../settings/DeleteCodesDialog'
import { splitForDelete } from '../settings/codeEdits'

/**
 * Settings: the shift codes. Non-guests add, edit (click a row) and delete
 * (tick rows) codes, with Undo and Redo, until Save to database.
 */
export function SettingsPage() {
  const { entries, guest, codes, controls, addingCode, setAddingCode, setCodeDialog } =
    useWorkspace()
  const [ticked, setTicked] = useState<Set<string>>(() => new Set())
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState(false)
  // Only codes still on screen count as ticked (Undo can take some away).
  const shown = entries.filter((e) => ticked.has(e.code)).map((e) => e.code)

  const openEdit = (item: Entry | null) => {
    setEditing(item)
    setCodeDialog(!!item)
  }
  const openDelete = (on: boolean) => {
    setDeleting(on)
    setCodeDialog(on)
  }
  const split = deleting ? splitForDelete(shown, codes.use) : null

  return (
    <>
      {!guest && <div className="line min-h-[44px]">{controls}</div>}
      <CodeList
        entries={entries}
        ticked={ticked}
        setTicked={setTicked}
        add={guest ? undefined : () => setAddingCode(true)}
        remove={guest ? undefined : () => openDelete(true)}
        open={guest ? undefined : openEdit}
      />
      <div className="line min-h-[44px] text-[12px] text-muted">
        {entries.length} codes
      </div>
      {!guest && addingCode && (
        <AddCodeDialog
          taken={codes.taken()}
          add={setAddingCode}
          onSave={codes.add}
        />
      )}
      {editing && (
        <EditCodeDialog
          item={editing}
          taken={codes.taken(editing.code)}
          use={codes.use(editing.code)}
          close={() => openEdit(null)}
          onSave={(next) => {
            codes.edit(editing.code, next)
            if (ticked.has(editing.code)) {
              const moved = new Set(ticked)
              moved.delete(editing.code)
              moved.add(next.code)
              setTicked(moved)
            }
          }}
        />
      )}
      {split && (
        <DeleteCodesDialog
          deletable={split.deletable}
          kept={split.kept}
          close={() => openDelete(false)}
          onDelete={() => {
            codes.remove(split.deletable)
            setTicked(new Set())
          }}
        />
      )}
    </>
  )
}
