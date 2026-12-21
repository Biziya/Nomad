import { useLayoutEffect, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { visibleRows } from './window'

export function useRowWindow(
  frame: RefObject<HTMLDivElement | null>,
  count: number,
  month: number,
  blocks: readonly unknown[],
) {
  const [full, setFull] = useState(false)
  const enabled = count > 150 && !full
  const [range, setRange] = useState({ start: 0, end: 48 })
  useLayoutEffect(() => {
    const box = frame.current
    if (!enabled || !box) return
    const table = box.querySelector('table')!
    // Empty teams have no grid index. Re-measure after reordering too.
    const rows = table.querySelectorAll('tr[data-worker-index]')
    let current: ReturnType<typeof visibleRows> | undefined
    function update() {
      if (!box) return
      const { top, bottom } = box.getBoundingClientRect()
      const next = visibleRows(
        count,
        (i) => rows[i].getBoundingClientRect(),
        top,
        bottom,
        current,
      )
      if (next === current) return
      current = next
      setRange(next)
    }
    // Browser search and printing need the entire table at once.
    function expand() {
      flushSync(() => setFull(true))
    }
    function keyboard(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f')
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
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- remeasure on month or roster changes
  }, [enabled, frame, count, month, blocks])
  return enabled ? range : null
}
