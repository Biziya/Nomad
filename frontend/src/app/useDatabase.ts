import { useCallback, useEffect, useState } from 'react'
import { api } from '../shared/api'
import { toView, type DatabaseView } from './fromDatabase'

export type DatabaseState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; view: DatabaseView }

/** Loads roster, codes and one year's schedule; reload() fetches again. */
export function useDatabase(year: number) {
  const [state, setState] = useState<DatabaseState>({ status: 'loading' })
  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setState({ status: 'loading' })
      try {
        const [roster, codes, schedule] = await Promise.all([
          api.roster(),
          api.codes(),
          api.schedule(year),
        ])
        const view = toView(roster, codes, schedule)
        setState({ status: 'ready', view })
        return true
      } catch (error) {
        setState({ status: 'error', message: (error as Error).message })
        return false
      }
    },
    [year],
  )
  useEffect(() => {
    load()
  }, [load])
  return { state, reload: load }
}
