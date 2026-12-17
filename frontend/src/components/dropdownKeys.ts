/** What a key does to a dropdown: the highlighted item, open or closed, choose it. */
export type DropdownState = { open: boolean; active: number }
export type DropdownStep = DropdownState & { choose?: boolean }

/** The next item (after `from`, wrapping) whose text starts with the typed letter. */
function match(texts: string[], letter: string, from: number) {
  const l = letter.toLowerCase()
  for (let i = 1; i <= texts.length; i++) {
    const at = (from + i) % texts.length
    if (texts[at].trim().toLowerCase().startsWith(l)) return at
  }
  return -1
}

/**
 * Keyboard rules, like a native select: closed, arrows / Enter / Space open
 * it and a letter picks the next match; open, arrows / Home / End move,
 * Enter or Space choose, Esc or Tab close. Null for keys it doesn't use.
 */
export function dropdownKey(
  key: string,
  { open, active }: DropdownState,
  texts: string[],
): DropdownStep | null {
  const last = texts.length - 1
  if (last < 0) return null
  if (key.length === 1 && key !== ' ') {
    const at = match(texts, key, active)
    if (at < 0) return null
    return open ? { open, active: at } : { open, active: at, choose: true }
  }
  if (!open)
    return ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)
      ? { open: true, active: Math.max(active, 0) }
      : null
  switch (key) {
    case 'ArrowDown':
      return { open, active: Math.min(active + 1, last) }
    case 'ArrowUp':
      return { open, active: Math.max(active - 1, 0) }
    case 'Home':
      return { open, active: 0 }
    case 'End':
      return { open, active: last }
    case 'Enter':
    case ' ':
      return { open: false, active, choose: true }
    case 'Escape':
    case 'Tab':
      return { open: false, active }
    default:
      return null
  }
}
