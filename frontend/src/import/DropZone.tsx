import { useRef, useState } from 'react'
import { FileSpreadsheet, Upload, X } from 'lucide-react'

/**
 * Step 2: drop one .xlsx here, or click to choose it. A second file or
 * another type is turned away with a message; nothing is read here. With a
 * file loaded, the round X in the top right corner removes it.
 */
export function DropZone({
  file,
  busy,
  onFile,
  onRefused,
  onRemove,
}: {
  file: File | null
  busy: boolean
  onFile: (file: File) => void
  onRefused: (message: string) => void
  onRemove: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  function take(files: FileList | null | undefined) {
    if (!files?.length) return
    if (files.length > 1) return onRefused('Drop one timesheet at a time.')
    const picked = files[0]
    if (!picked.name.toLowerCase().endsWith('.xlsx'))
      return onRefused(
        "This doesn't look like a timesheet. Upload the department's Excel timesheet (.xlsx).",
      )
    onFile(picked)
  }

  return (
    <div className="drop-box">
      <button
        type="button"
        className={'drop-zone' + (over ? ' over' : '')}
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          if (!busy) take(e.dataTransfer.files)
        }}
      >
        {file ? <FileSpreadsheet /> : <Upload />}
        <span>
          {busy
            ? 'Reading ' + (file?.name ?? 'the timesheet') + '…'
            : file
              ? file.name + ' · drop another file to replace it'
              : 'Drop the timesheet here, or click to choose it'}
        </span>
        <small>One Excel file (.xlsx), up to 5 MB</small>
      </button>
      {/* Outside the button, so its click doesn't reach the button again. */}
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        aria-label="Timesheet file"
        hidden
        onChange={(e) => {
          take(e.target.files)
          e.target.value = ''
        }}
      />
      {file && (
        <button
          type="button"
          className="drop-remove"
          aria-label="Remove file"
          title="Remove file"
          disabled={busy}
          onClick={onRemove}
        >
          <X />
        </button>
      )}
    </div>
  )
}
