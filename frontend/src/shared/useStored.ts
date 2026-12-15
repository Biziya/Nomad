import { useState } from 'react'
import { persist, type openStore, type Records } from './storage'
import type { Notify } from './toasts'

export function useStored(store: ReturnType<typeof openStore>, notify: Notify) {
  const [records, setRecords] = useState(store.initial)

  function save<K extends keyof Records>(key: K) {
    return (next: Records[K]) => {
      if (!persist(store, key, next, (message) => notify('error', message)))
        return false
      setRecords((current) => ({ ...current, [key]: next }))
      return true
    }
  }
  return { records, save }
}
