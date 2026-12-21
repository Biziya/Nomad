import { useEffect, type FormEvent } from 'react'

/** Ctrl/Cmd+Z undoes; Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z redoes. Form fields keep their own undo. */
export function useUndoShortcuts(
  disabled: boolean,
  travel: (forward: boolean) => void,
) {
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        disabled ||
        document.querySelector('dialog[open]') ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      travel(key === 'y' || e.shiftKey)
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
}

/** Ctrl/Cmd+S saves to the database, also from a form field. */
export function useSaveShortcut(disabled: boolean, save: () => void) {
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's')
        return
      // Stops the browser's own "Save page as" either way.
      e.preventDefault()
      if (!disabled && !document.querySelector('dialog[open]')) save()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
}

/** Strips leading spaces from text fields while keeping the caret in place. */
export function trimLeadingSpace(event: FormEvent) {
  const field = event.target
  if (
    field instanceof HTMLInputElement &&
    ['text', 'search', 'tel'].includes(field.type) &&
    /^\s/.test(field.value)
  ) {
    const value = field.value.trimStart()
    const pos = Math.max(
      0,
      (field.selectionStart ?? 0) - (field.value.length - value.length),
    )
    field.value = value
    field.setSelectionRange(pos, pos)
  }
}

/** Centers today's column, allowing for the sticky name columns. */
export function scrollToToday(container: HTMLElement | null) {
  const day = container?.querySelector<HTMLElement>('th.today')
  if (!container || !day) return
  const pinned = Array.from(
    container.querySelectorAll<HTMLElement>('th[rowspan="3"]'),
  )
    .filter((th) => getComputedStyle(th).position === 'sticky')
    .reduce((total, th) => total + th.offsetWidth, 0)
  container.scrollLeft =
    day.offsetLeft - (container.clientWidth + pinned - day.offsetWidth) / 2
}
