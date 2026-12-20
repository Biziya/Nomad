import { useSyncExternalStore } from 'react'
import { API_BASE } from '../shared/apiBase'
import { checkWebsiteAccess, type Me, type WebsiteAccess } from './websiteAccess'

export type { Me, WebsiteAccess }

/*
 * The one shared answer of GET /api/me: the access check, the header's user
 * card and the role logic all read it from here. useAccessCheck refreshes it.
 */
let access: WebsiteAccess | null = null
let loading: Promise<WebsiteAccess> | null = null
const listeners = new Set<() => void>()

/** Asks the API again; callers at the same time share one request. */
export function refreshAccess() {
  loading ??= checkWebsiteAccess(API_BASE).then((result) => {
    access = result
    loading = null
    listeners.forEach((listener) => listener())
    return result
  })
  return loading
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The access answer; null until the first check has finished. */
export function useAccess() {
  return useSyncExternalStore(subscribe, () => access)
}

/** The signed-in account (live, or the saved one while offline); null while unknown. */
export function useMe() {
  return useAccess()?.me ?? null
}
