import { useEffect, useSyncExternalStore } from 'react'

/** GET /api/me: the signed-in Windows account and its role in Nomad. */
export type Me = {
  name: string
  account: string
  domain: string
  role: string
  verifiedAt: string
}

let me: Me | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Asks the API who is signed in. Null while unknown, offline or signed out. */
export function reloadMe() {
  loading ??= (async () => {
    try {
      const response = await fetch('/api/me', {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      })
      if (!response.ok) throw new Error(String(response.status))
      me = (await response.json()) as Me
    } catch {
      me = null
    }
    loading = null
    listeners.forEach((listener) => listener())
  })()
  return loading
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The signed-in account, shared by every caller; loads once on first use. */
export function useMe() {
  useEffect(() => {
    if (!me) void reloadMe()
  }, [])
  return useSyncExternalStore(subscribe, () => me)
}
