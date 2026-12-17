import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Entry } from '../data'
import { Badge } from '../components/Badge'
import { Modal } from '../components/Modal'
const palette = [
  '#bcf0cf',
  '#ffe0a1',
  '#fff2a5',
  '#c9dcfa',
  '#bcb7f5',
  '#ffa9af',
  '#adf1ef',
  '#ebd8f5',
]

export function SettingsPage({
  entries,
  add,
  remove,
}: {
  entries: Entry[]
  add?: (v: boolean) => void
  /** Deletes an unused code (saved with the next Save); hidden for guests. */
  remove?: (code: string) => void
}) {
  return (
    <>
      <div className="toolbar line">
        <h2 className="text-[18px] tracking-[-0.5px]">Schedule codes</h2>
        {add && (
          <button className="primary" onClick={() => add(true)}>
            <Plus />
            Add code
          </button>
        )}
      </div>
      <div className="frame">
        <table className="settings min-w-[640px] text-[13px] [&_tr:hover]:bg-canvas">
          <thead>
            <tr>
              <th>Code</th>
              <th>Утга</th>
              <th>Description</th>
              {remove && <th aria-label="Delete" />}
            </tr>
          </thead>
          <tbody>
            {entries.map((item) => (
              <tr key={item.code}>
                <td>
                  <Badge item={item} />
                </td>
                <td className="w-[49%]" lang="mn">
                  {item.mn}
                </td>
                <td>{item.en}</td>
                {remove && (
                  <td className="w-10">
                    <button
                      className="icon-button"
                      aria-label={'Delete code ' + item.code}
                      title="Delete (only if no day uses it)"
                      onClick={() => remove(item.code)}
                    >
                      <Trash2 />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
export function AddCodeDialog({
  lookup,
  add,
  onSave,
}: {
  lookup: Record<string, Entry>
  add: (v: boolean) => void
  onSave: (item: Entry) => boolean
}) {
  const [error, setError] = useState('')
  const [hex, setHex] = useState(palette[0])
  return (
    <Modal title="Add code" close={() => add(false)}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const values = new FormData(e.currentTarget)
          const code = String(values.get('code')).trim().toUpperCase()
          if (lookup[code]) return setError('That code is taken. Try another.')
          setError('')
          if (
            onSave({
              code,
              mn: String(values.get('mn')).trim(),
              en: String(values.get('en')).trim(),
              color: hex,
            })
          )
            add(false)
        }}
      >
        <label>
          <span>Code</span>
          <input
            onChange={() => setError('')}
            name="code"
            required
            maxLength={5}
            pattern="[A-Za-z0-9+]{1,5}"
            title="Use letters, numbers or +"
          />
        </label>
        <label>
          <span>Утга</span>
          <input name="mn" required pattern=".*\S.*" />
        </label>
        <label>
          <span>Description</span>
          <input name="en" required pattern=".*\S.*" />
        </label>
        <fieldset>
          <legend>Color</legend>
          {palette.map((color, i) => (
            <input
              key={color}
              type="radio"
              aria-label={'Color ' + (i + 1)}
              name="preset"
              value={color}
              checked={hex.toLowerCase() === color}
              onChange={() => setHex(color)}
              style={{ background: color }}
            />
          ))}
        </fieldset>
        <label htmlFor="hex-color">
          <span>Hex color</span>
          <div className="hex">
            <input
              aria-label="Custom color"
              type="color"
              value={/^#[a-f0-9]{6}$/i.test(hex) ? hex : palette[0]}
              onChange={(e) => setHex(e.target.value)}
            />
            <input
              id="hex-color"
              required
              pattern="#[0-9a-fA-F]{6}"
              placeholder="#12AB34"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
            />
          </div>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">Add code</button>
      </form>
    </Modal>
  )
}
