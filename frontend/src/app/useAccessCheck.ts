import { useCallback, useEffect, useRef } from 'react'
import { refreshAccess, useAccess } from './account'

// While the backend has not answered (offline, or no Windows sign-in yet).
export const RETRY_MS = 10_000
// Once it has: notice group changes without a reload.
export const REFRESH_MS = 60_000

/**
 * The website access of the signed-in Windows user (see websiteAccess.ts),
 * or null while the first check runs. retry() asks the backend again now.
 */
export function useAccessCheck() {
  const access = useAccess()
  const checkNow = useRef(() => {})

  useEffect(() => {
    let active = true
    let timer: number | undefined
    function check() {
      void refreshAccess().then((result) => {
        if (!active) return
        // A retry during a check shares its request; one timer stays.
        window.clearTimeout(timer)
        timer = window.setTimeout(check, result.source === 'backend' ? REFRESH_MS : RETRY_MS)
      })
    }
    checkNow.current = check
    check()
    return () => {
      active = false
      window.clearTimeout(timer)
      checkNow.current = () => {}
    }
  }, [])

  const retry = useCallback(() => checkNow.current(), [])
  return { access, retry }
}
