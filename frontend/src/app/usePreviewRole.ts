import { useState } from 'react'
import type { Notify } from '../shared/toasts'

const KEY = 'nomad.previewRole'

function readRole() {
  try {
    return sessionStorage.getItem(KEY) || 'Developer'
  } catch {
    return 'Developer'
  }
}

/** Session-only access preview. Storage failures fall back to memory. */
export function usePreviewRole(notify: Notify) {
  const [role, setRole] = useState(readRole)
  function choose(next: string) {
    try {
      sessionStorage.setItem(KEY, next)
      notify(
        'success',
        'You’re now seeing the ' + next + ' view.',
        'View changed',
      )
    } catch {
      notify(
        'warning',
        'This view will reset when you reload the page.',
        'View not remembered',
      )
    }
    setRole(next)
  }
  return [role, choose] as const
}
