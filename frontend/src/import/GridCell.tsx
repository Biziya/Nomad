import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'

/**
 * One preview cell the user can change: click (or Enter) opens a text box,
 * or a list of codes when options are given. Enter or leaving the box keeps
 * the value, Escape drops it. An edited cell gets a blue corner and, while
 * open, "Reset to file value".
 */
export function GridCell({
  as: Tag = 'td',
  id,
  className = '',
  style,
  title,
  label,
  value,
  edited,
  options,
  onCommit,
  onReset,
  children,
}: {
  as?: 'td' | 'th'
  id?: string
  className?: string
  style?: CSSProperties
  title?: string
  /** What the cell is, for screen readers: "Employee code, row 19". */
  label: string
  /** The value the editor starts from. */
  value: string
  edited: boolean
  /** Codes to choose from; a text box when absent. */
  options?: string[]
  onCommit: (value: string) => void
  onReset: () => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  // Escape closes without keeping, even if the closing box still reports a blur.
  const dropped = useRef(false)
  const classes =
    className + (edited ? ' edited' : '') + (open ? ' editing' : '') + ' editable'

  function close() {
    dropped.current = true
    setOpen(false)
  }

  function commit(next: string) {
    if (dropped.current) return
    dropped.current = true
    setOpen(false)
    if (next.trim() !== value.trim()) onCommit(next.trim())
  }

  function openEditor() {
    dropped.current = false
    setOpen(true)
  }

  const reset = edited && (
    <button
      type="button"
      className="cell-reset"
      // Before the box loses focus, so its blur doesn't keep the typed value.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        close()
        onReset()
      }}
    >
      <RotateCcw /> Reset to file value
    </button>
  )

  if (!open)
    return (
      <Tag
        id={id}
        className={classes}
        style={style}
        title={title}
        scope={Tag === 'th' ? 'row' : undefined}
        tabIndex={options ? undefined : 0}
        aria-label={label + ': ' + (value || 'empty') + (edited ? ' (edited)' : '')}
        onClick={() => openEditor()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') openEditor()
        }}
      >
        {children}
      </Tag>
    )

  const list = options && (value && !options.includes(value) ? [value, ...options] : options)
  return (
    <Tag id={id} className={classes} style={style} scope={Tag === 'th' ? 'row' : undefined}>
      {list ? (
        <select
          autoFocus
          aria-label={label}
          defaultValue={value}
          onChange={(e) => commit(e.target.value)}
          onBlur={() => close()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close()
          }}
        >
          <option value="">(empty)</option>
          {list.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      ) : (
        <input
          autoFocus
          aria-label={label}
          defaultValue={value}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(e.currentTarget.value)
            if (e.key === 'Escape') close()
          }}
        />
      )}
      {reset && <div className="cell-editor">{reset}</div>}
    </Tag>
  )
}
