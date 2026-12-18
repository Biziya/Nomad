import { useWorkspace } from '../app/workspace'
import { CodeList } from '../settings/CodeList'
import { AddCodeDialog } from '../settings/AddCodeDialog'

/** Settings: the shift codes, with Add code and delete for non-guests. */
export function SettingsPage() {
  const { entries, guest, codes, controls, lookup, addingCode, setAddingCode } =
    useWorkspace()
  return (
    <>
      <CodeList
        entries={entries}
        add={guest ? undefined : setAddingCode}
        remove={guest ? undefined : codes.remove}
      />
      <div className="line min-h-[44px] text-[12px] text-muted">
        {entries.length} codes
        {controls}
      </div>
      {!guest && addingCode && (
        <AddCodeDialog lookup={lookup} add={setAddingCode} onSave={codes.add} />
      )}
    </>
  )
}
