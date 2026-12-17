import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../shared/api'
import { toView, type DatabaseView } from './fromDatabase'

export type DatabaseState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; view: DatabaseView; year: number }

/**
 * Loads roster, codes and one year's schedule; reload() fetches again.
 * Switching years loads quietly: the old year stays on screen until the new
 * one arrives, and an answer for a year no longer wanted is dropped.
 */
export function useDatabase(year: number) {
  const [state, setState] = useState<DatabaseState>({ status: 'loading' })
  const loaded = useRef(false)
  const latest = useRef(0)
  const load = useCallback(
    async (quiet = false) => {
      const ticket = ++latest.current
      if (!quiet) setState({ status: 'loading' })
      try {
        const [roster, codes, schedule] = await Promise.all([
          api.roster(),
          api.codes(),
          api.schedule(year),
        ])
        if (ticket !== latest.current) return false
        const view = toView(roster, codes, schedule)
        loaded.current = true
        setState({ status: 'ready', view, year })
        return true
      } catch (error) {
        if (ticket !== latest.current) return false
        setState({ status: 'error', message: (error as Error).message })
        return false
      }
    },
    [year],
  )
  useEffect(() => {
    load(loaded.current)
  }, [load])
  return { state, reload: load }
}
