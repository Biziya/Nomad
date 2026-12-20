import { useState } from 'react'
import type { Notify } from '../shared/toasts'
import { useMe } from './account'
import { ROLE_PREVIEW, shownRole } from './roles'

const KEY = 'nomad.previewRole'

function readPreview() {
  if (!ROLE_PREVIEW) return null
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

/**
 * The role from the signed-in account (GET /api/me). In development builds
 * (or with VITE_ROLE_PREVIEW=true) another role can be previewed for this
 * tab; the server still checks the real role on every save.
 */
export function usePreviewRole(notify: Notify) {
  const me = useMe()
  const [preview, setPreview] = useState(readPreview)
  function choose(next: string) {
    if (!ROLE_PREVIEW) return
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
    setPreview(next)
  }
  return [shownRole(me?.role, preview), choose] as const
}
