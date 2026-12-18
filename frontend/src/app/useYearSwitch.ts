import { useEffect, useRef } from 'react'
import type { useHistory } from '../shared/useHistory'
import type { Notify } from '../shared/toasts'
import type { usePending } from './usePending'

type Target = { year: number; month: number }

/**
 * Moving to another month, which may be in another year. Edits save on
 * their own, so a year switch only waits while one is still on its way.
 * Undo steps belong to their year and are dropped on leaving it.
 */
export function useYearSwitch({
  year,
  setYear,
  month,
  setMonth,
  unsaved,
  history,
  notify,
  reset,
}: {
  year: number
  setYear: (year: number) => void
  month: number
  setMonth: (month: number) => void
  unsaved: ReturnType<typeof usePending>
  history: ReturnType<typeof useHistory>
  notify: Notify
  reset: () => void
}) {
  // The month to show once the new year has loaded.
  const next = useRef<number | null>(null)
  useEffect(() => {
    if (next.current === null) return
    setMonth(next.current)
    next.current = null
  }, [year, setMonth])

  return {
    go(to: Target) {
      if (to.year === year) {
        if (to.month !== month) reset()
        return setMonth(to.month)
      }
      if (unsaved.count)
        return notify(
          'warning',
          'Your last change is still saving. Try again in a moment.',
          'Still saving',
        )
      reset()
      history.clear()
      unsaved.clear()
      next.current = to.month
      setYear(to.year)
    },
  }
}
