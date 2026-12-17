import { useEffect, useRef, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { Modal } from '../components/Modal'
import type { useHistory } from '../shared/useHistory'
import type { usePending } from './usePending'

type Target = { year: number; month: number }

/**
 * Moving to another month, which may be in another year. Unsaved changes
 * belong to the year they were made in, so leaving a year with any asks
 * first: save them, discard them, or stay.
 */
export function useYearSwitch({
  year,
  setYear,
  month,
  setMonth,
  unsaved,
  history,
  reset,
  save,
}: {
  year: number
  setYear: (year: number) => void
  month: number
  setMonth: (month: number) => void
  unsaved: ReturnType<typeof usePending>
  history: ReturnType<typeof useHistory>
  reset: () => void
  /** Opens the Save review; the callback runs once it saved. */
  save: (then: () => void) => void
}) {
  const [asking, setAsking] = useState<Target | null>(null)
  // The month to show once the new year has loaded.
  const next = useRef<number | null>(null)
  useEffect(() => {
    if (next.current === null) return
    setMonth(next.current)
    next.current = null
  }, [year, setMonth])

  function leave(to: Target) {
    reset()
    history.clear()
    unsaved.clear()
    next.current = to.month
    setYear(to.year)
  }

  return {
    go(to: Target) {
      if (to.year === year) {
        if (to.month !== month) reset()
        return setMonth(to.month)
      }
      if (unsaved.count) setAsking(to)
      else leave(to)
    },
    dialog: asking && (
      <Modal
        icon={CalendarClock}
        title={'Leave ' + year + '?'}
        close={() => setAsking(null)}
      >
        <p className="mt-3 text-[13px]">
          You have {unsaved.count} unsaved{' '}
          {unsaved.count === 1 ? 'change' : 'changes'} in {year}. They belong to{' '}
          {year}, so save or discard them before opening {asking.year}.
        </p>
        <div className="review-buttons mt-[22px] flex flex-wrap justify-end gap-[9px]">
          <button
            className="control"
            data-autofocus
            onClick={() => setAsking(null)}
          >
            Stay in {year}
          </button>
          <button
            className="primary danger"
            onClick={() => {
              setAsking(null)
              leave(asking)
            }}
          >
            Discard and open {asking.year}
          </button>
          <button
            className="primary"
            onClick={() => {
              const to = asking
              setAsking(null)
              save(() => leave(to))
            }}
          >
            Save first
          </button>
        </div>
      </Modal>
    ),
  }
}
