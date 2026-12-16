import { useState } from 'react'
import {
  persist,
  type BrowserStore,
  InvalidData,
  type Records,
} from './storage'
import type { Notify } from './toasts'

export function useStored(initial: BrowserStore, notify: Notify) {
  const [store, setStore] = useState(initial)
  const [records, setRecords] = useState(store.initial)

  function save<K extends keyof Records>(key: K) {
    return (next: Records[K]) => {
      if (!persist(store, key, next, (message) => notify('error', message)))
        return false
      setRecords((current) => ({ ...current, [key]: next }))
      return true
    }
  }
  function refresh(confirmRequired: boolean) {
    try {
      const next = store.refresh()
      if (!next) {
        notify(
          'success',
          'No other tab changed the data.',
          'Already up to date',
        )
        return 'unchanged'
      }
      if (confirmRequired) return 'confirm'
      setStore(next)
      setRecords(next.initial)
      notify('success', 'Showing the latest saved data.', 'Refreshed')
      return next.initial
    } catch (error) {
      notify(
        'error',
        error instanceof InvalidData
          ? 'Saved data is invalid. Your current data was preserved.'
          : 'Check browser storage and try again.',
        'Couldn’t refresh',
      )
      return 'failed'
    }
  }
  return { records, save, refresh }
}
