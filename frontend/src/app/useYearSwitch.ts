import { useEffect, useRef, useState } from 'react'
import type { useHistory } from '../shared/useHistory'
import type { usePending } from './usePending'

type Target = { year: number; month: number }

/**
 * Moving to another month, which may be in another year. Unsaved edits
 * belong to the year on screen, so leaving it with edits asks first:
 * Save, Discard or Stay. Undo steps are dropped on leaving a year.
 */
export function useYearSwitch({
  year,
  setYear,
  month,
  setMonth,
  unsaved,
  history,
  save,
  reset,
}: {
  year: number
  setYear: (year: number) => void
  month: number
  setMonth: (month: number) => void
  unsaved: ReturnType<typeof usePending>
  history: ReturnType<typeof useHistory>
  /** Resolves true once nothing is left unsaved. */
  save: () => Promise<boolean>
  reset: () => void
}) {
  // The month to show once the new year has loaded.
  const next = useRef<number | null>(null)
  const [asking, setAsking] = useState<Target | null>(null)
  useEffect(() => {
    if (next.current === null) return
    setMonth(next.current)
    next.current = null
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- runs once the new year has loaded
  }, [year, setMonth])

  function leave(to: Target) {
    setAsking(null)
    reset()
    history.clear()
    unsaved.clear()
    next.current = to.month
    setYear(to.year)
  }

  return {
    /** The month the user wants to go to while unsaved edits wait for an answer. */
    asking,
    go(to: Target) {
      if (to.year === year) {
        if (to.month !== month) reset()
        return setMonth(to.month)
      }
      if (unsaved.count) return setAsking(to)
      leave(to)
    },
    async saveAndGo() {
      if (asking && (await save())) leave(asking)
      else setAsking(null)
    },
    discardAndGo: () => asking && leave(asking),
    stay: () => setAsking(null),
  }
}
