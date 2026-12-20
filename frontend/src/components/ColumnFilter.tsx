import { useCallback, useState, type SyntheticEvent } from 'react'
import { ChevronDown, ChevronUp, Search } from 'lucide-react'
import { usePortalMenu } from './usePortalMenu'

// Events inside the menu stay in the menu: React passes portal events up to
// the table, which would otherwise sort, open a person or start a selection.
const keep = (e: SyntheticEvent) => e.stopPropagation()

/**
 * The one Excel-style column filter: an arrow button in a table header (down,
 * up while open) that
 * opens a menu of the column's unique values. All / none, a search box, a
 * checkbox per value, then Cancel or OK. A filtered column's arrow is green.
 * Used on All workers, Removed people and the Schedule page.
 */
export function ColumnFilter({
  label,
  values,
  chosen,
  onApply,
  allLabel = 'Select all',
  noneLabel = 'Unselect all',
}: {
  /** The column's name, for the button's accessible name. */
  label: string
  /** The values to list (see valuesFor in shared/columnFilters.ts). */
  values: string[]
  /** The values chosen now; undefined means the column isn't filtered. */
  chosen: string[] | undefined
  /** The new choice, or null when every value is chosen. */
  onApply: (chosen: string[] | null) => void
  allLabel?: string
  noneLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const close = useCallback(() => setOpen(false), [])
  const menu = usePortalMenu<HTMLButtonElement, HTMLDivElement>(
    open,
    close,
    'left',
  )
  const words = query.trim().toLowerCase()
  const shown = words
    ? values.filter((v) => v.toLowerCase().includes(words))
    : values

  function start() {
    setDraft(new Set(chosen ? values.filter((v) => chosen.includes(v)) : values))
    setQuery('')
    setOpen(true)
  }
  function mark(list: string[], on: boolean) {
    setDraft((old) => {
      const next = new Set(old)
      for (const v of list) {
        if (on) next.add(v)
        else next.delete(v)
      }
      return next
    })
  }
  function apply() {
    if (!draft.size) return
    onApply(values.every((v) => draft.has(v)) ? null : [...draft])
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        ref={menu.anchor}
        className="column-filter"
        data-active={chosen ? '' : undefined}
        aria-label={'Filter ' + label + (chosen ? ' (filtered)' : '')}
        title={chosen ? 'Filtered: ' + chosen.join(', ') : 'Filter ' + label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerDown={keep}
        onClick={(e) => {
          e.stopPropagation()
          if (open) setOpen(false)
          else start()
        }}
      >
        {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
      </button>
      {menu.portal(
        <div
          ref={menu.menu}
          role="dialog"
          aria-label={'Filter ' + label}
          className="filter-menu"
          style={menu.style}
          onPointerDown={keep}
          onMouseDown={keep}
          onClick={keep}
          onDoubleClick={keep}
          onFocus={keep}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Escape') {
              e.preventDefault()
              setOpen(false)
              menu.anchor.current?.focus()
            }
            if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
              e.preventDefault()
              apply()
            }
          }}
        >
          <div className="filter-all">
            <button type="button" onClick={() => mark(shown, true)}>
              {allLabel}
            </button>
            <button type="button" onClick={() => mark(shown, false)}>
              {noneLabel}
            </button>
          </div>
          <label className="filter-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              autoFocus
              autoComplete="off"
              aria-label={'Search ' + label}
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <ul className="filter-values">
            {shown.map((v) => (
              <li key={v}>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.has(v)}
                    onChange={(e) => mark([v], e.target.checked)}
                  />
                  <span>{v}</span>
                </label>
              </li>
            ))}
            {!shown.length && <li className="filter-none">No match</li>}
          </ul>
          <div className="filter-buttons">
            <button type="button" className="control" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className="primary"
              disabled={!draft.size}
              onClick={apply}
            >
              OK
            </button>
          </div>
        </div>,
      )}
    </>
  )
}
