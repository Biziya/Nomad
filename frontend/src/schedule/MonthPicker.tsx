import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { firstYear, lastYear, monthGrid, months } from './calendar'

/**
 * The month on screen; clicking it opens a panel with the year (‹ 2026 ›)
 * and its 12 months. Picking a month in another year goes through go(),
 * which asks first when unsaved edits would be left behind. Esc or a click outside closes it.
 */
export function MonthPicker({
  year,
  month,
  go,
}: {
  year: number
  month: number
  go: (to: { year: number; month: number }) => void
}) {
  const [open, setOpen] = useState(false)
  const [shownYear, setShownYear] = useState(year)
  const root = useRef<HTMLDivElement>(null)
  const grid = monthGrid(shownYear, { year, month })

  function toggle() {
    setShownYear(year)
    setOpen(!open)
  }
  function close(focus = true) {
    setOpen(false)
    if (focus)
      root.current?.querySelector<HTMLElement>('.month-button')?.focus()
  }

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', away)
    // Start on the month shown, or the first month of another year.
    root.current
      ?.querySelector<HTMLElement>('.month-grid [aria-pressed="true"]')
      ?.focus()
    return () => document.removeEventListener('pointerdown', away)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- only opening and closing should re-run it
  }, [open])

  // Arrow keys move through the 4 × 3 grid.
  function move(e: KeyboardEvent, at: number) {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[
      e.key
    ]
    if (by === undefined) return
    e.preventDefault()
    const next = Math.min(11, Math.max(0, at + by))
    const buttons =
      root.current?.querySelectorAll<HTMLElement>('.month-grid button')
    buttons?.[next]?.focus()
  }

  return (
    <div
      ref={root}
      className="month-picker"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          close()
        }
      }}
    >
      <button
        type="button"
        className="month-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={'Choose month, showing ' + months[month] + ' ' + year}
        onClick={toggle}
      >
        {months[month]} {year}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="month-panel" role="dialog" aria-label="Choose month">
          <div className="month-panel-year">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous year"
              disabled={shownYear <= firstYear}
              onClick={() => setShownYear(shownYear - 1)}
            >
              <ChevronLeft />
            </button>
            <strong aria-live="polite">{shownYear}</strong>
            <button
              type="button"
              className="icon-button"
              aria-label="Next year"
              disabled={shownYear >= lastYear}
              onClick={() => setShownYear(shownYear + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="month-grid">
            {grid.map((m) => (
              <button
                key={m.month}
                type="button"
                aria-label={m.name + ' ' + shownYear}
                aria-pressed={m.shown}
                data-today={m.today || undefined}
                disabled={m.disabled}
                onKeyDown={(e) => move(e, m.month)}
                onClick={() => {
                  close()
                  go({ year: shownYear, month: m.month })
                }}
              >
                {m.short}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
