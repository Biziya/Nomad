import { useLayoutEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { visibleRows } from './window'

export function useRowWindow(
  frame: RefObject<HTMLDivElement | null>,
  count: number,
  month: number,
) {
  const [full, setFull] = useState(false)
  const enabled = count > 150 && !full
  const [range, setRange] = useState({ start: 0, end: 48 })
  useLayoutEffect(() => {
    const box = frame.current
    if (!enabled || !box) return
    const table = box.querySelector('table')!
    const rows = table.rows
    const offset = table.tHead!.rows.length
    let current: ReturnType<typeof visibleRows> | undefined
    function update() {
      if (!box) return
      const { top, bottom } = box.getBoundingClientRect()
      const next = visibleRows(
        count,
        (i) => rows[i + offset].getBoundingClientRect(),
        top,
        bottom,
        current,
      )
      if (next === current) return
      current = next
      setRange(next)
    }
    // Keep native tab order, browser search and printing for the entire table.
    function expand() {
      flushSync(() => setFull(true))
    }
    function keyboard(event: KeyboardEvent) {
      if (
        (event.key === 'Tab' &&
          !(
            event.target instanceof Element && event.target.closest('dialog')
          )) ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f')
      )
        expand()
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(box)
    observer.observe(table)
    box.addEventListener('scroll', update)
    window.addEventListener('keydown', keyboard, true)
    window.addEventListener('beforeprint', expand)
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', update)
      window.removeEventListener('keydown', keyboard, true)
      window.removeEventListener('beforeprint', expand)
    }
  }, [enabled, frame, count, month])
  return enabled ? range : null
}
