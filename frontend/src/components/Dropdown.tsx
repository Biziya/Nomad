import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { dropdownKey } from './dropdownKeys'
import { usePortalMenu } from './usePortalMenu'

export type DropdownOption = { value: string; label?: ReactNode; text?: string }

/**
 * The one dropdown used everywhere instead of the browser's select: the
 * chosen value with an arrow, a list with a check on the chosen item, and
 * keyboard rules like a select (dropdownKeys.ts). With a name it also puts
 * a hidden input in its form, so form submits read it as before.
 */
export function Dropdown({
  value,
  options,
  onChange,
  name,
  id: buttonId,
  label,
  placeholder = 'Choose…',
  disabled,
  className = '',
  align = 'left',
}: {
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  /** Form field name for the hidden input. */
  name?: string
  /** Id for the button, so a <label htmlFor> can point at it. */
  id?: string
  /** Accessible name when no visible label points at it. */
  label?: string
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Line the list up with the button's right edge instead of its left. */
  align?: 'left' | 'right'
}) {
  const id = useId()
  const chosen = options.findIndex((o) => o.value === value)
  const [state, setState] = useState({ open: false, active: chosen })
  const texts = options.map((o) => o.text ?? o.value)
  const shown = options[chosen]

  // The list sits in a portal above sticky headers; clicking elsewhere,
  // scrolling or resizing closes it.
  const shut = useCallback(() => setState((s) => ({ ...s, open: false })), [])
  const menu = usePortalMenu<HTMLDivElement, HTMLUListElement>(
    state.open,
    shut,
    align,
  )

  // Keep the highlighted item in view while moving with the keyboard.
  useEffect(() => {
    if (state.open)
      menu.menu.current
        ?.querySelector('[data-active]')
        ?.scrollIntoView({ block: 'nearest' })
  }, [state, menu.menu])

  function pick(at: number) {
    setState({ open: false, active: at })
    if (options[at] && options[at].value !== value) onChange(options[at].value)
  }

  return (
    <div
      ref={menu.anchor}
      className={'dropdown ' + className}
      data-open={state.open || undefined}
      data-up={(state.open && menu.up) || undefined}
    >
      {name !== undefined && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        id={buttonId}
        className="dropdown-button"
        aria-haspopup="listbox"
        aria-expanded={state.open}
        aria-controls={id}
        aria-label={label}
        aria-activedescendant={
          state.open && state.active >= 0 ? id + '-' + state.active : undefined
        }
        disabled={disabled}
        onClick={() =>
          setState((s) => ({
            open: !s.open,
            active: s.open ? s.active : chosen,
          }))
        }
        onKeyDown={(e) => {
          // Closed, keys count from the chosen item.
          const now = state.open ? state : { open: false, active: chosen }
          const step = dropdownKey(e.key, now, texts)
          if (!step) return
          if (e.key !== 'Tab') e.preventDefault()
          if (step.choose) pick(step.active)
          else setState(step)
        }}
      >
        <span className={shown ? '' : 'dropdown-placeholder'}>
          {shown ? (shown.label ?? shown.value) : placeholder}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      {menu.portal(
        <ul
          ref={menu.menu}
          id={id}
          role="listbox"
          className="dropdown-list"
          tabIndex={-1}
          style={menu.style}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={id + '-' + i}
              role="option"
              aria-selected={i === chosen}
              data-active={i === state.active || undefined}
              onPointerEnter={() => setState((s) => ({ ...s, active: i }))}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
            >
              <Check aria-hidden="true" />
              {o.label ?? o.value}
            </li>
          ))}
        </ul>,
      )}
    </div>
  )
}
