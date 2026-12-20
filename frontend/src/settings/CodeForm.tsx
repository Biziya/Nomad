import { useState } from 'react'
import type { Entry } from '../data'
import { normalizeCode } from './codeEdits'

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

/**
 * The one code form, for Add code and Edit code: Code, Утга, Description and
 * colour. The code is trimmed and upper-cased; problem(code) says what stops
 * it (taken, in use…) and blocks the save.
 */
export function CodeForm({
  initial,
  submit,
  problem,
  onSave,
  onCancel,
}: {
  /** The code being edited; none when adding. */
  initial?: Entry
  submit: string
  problem: (code: string) => string | null
  onSave: (item: Entry) => void
  onCancel?: () => void
}) {
  const [error, setError] = useState('')
  const [hex, setHex] = useState(initial?.color ?? palette[0])
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        const values = new FormData(e.currentTarget)
        const code = normalizeCode(String(values.get('code')))
        const found = problem(code)
        if (found) return setError(found)
        setError('')
        onSave({
          code,
          mn: String(values.get('mn')).trim(),
          en: String(values.get('en')).trim(),
          color: hex,
        })
      }}
    >
      <label>
        <span>Code</span>
        <input
          onChange={() => setError('')}
          name="code"
          defaultValue={initial?.code}
          required
          autoCapitalize="characters"
          title="Up to 5 letters, numbers or +"
        />
      </label>
      <label>
        <span>Утга</span>
        <input name="mn" defaultValue={initial?.mn} required pattern=".*\S.*" />
      </label>
      <label>
        <span>Description</span>
        <input name="en" defaultValue={initial?.en} required pattern=".*\S.*" />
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
      {onCancel ? (
        <div className="line justify-end">
          <button type="button" className="control" onClick={onCancel}>
            Cancel
          </button>
          <button className="primary">{submit}</button>
        </div>
      ) : (
        <button className="primary">{submit}</button>
      )}
    </form>
  )
}
