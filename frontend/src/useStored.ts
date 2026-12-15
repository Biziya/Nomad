import { useState } from 'react'
import { persist, type openStore, type Records } from './storage'
export function useStored<K extends keyof Records>(
  store: ReturnType<typeof openStore>,
  key: K,
) {
  const [value, set] = useState(store.initial[key])
  function save(next: Records[K]) {
    if (!persist(store, key, next)) return false
    set(next)
    return true
  }
  return [value, save] as const
}
