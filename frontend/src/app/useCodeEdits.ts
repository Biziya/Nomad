import { useMemo } from 'react'
import type { Entry } from '../data'
import type { Notify } from '../shared/toasts'
import type { DatabaseView } from './fromDatabase'
import { codeUses } from './pending'
import type { usePending } from './usePending'

/**
 * Adding and deleting shift codes, with undo, until Save to database;
 * a code can only be deleted while no day on screen uses it.
 */
export function useCodeEdits({
  view,
  unsaved,
  notify,
}: {
  view: DatabaseView
  unsaved: ReturnType<typeof usePending>
  notify: Notify
}) {
  const { pending } = unsaved
  const entries = useMemo(
    () => [
      ...view.entries.filter((e) => !pending.removedCodes.includes(e.code)),
      ...pending.codes,
    ],
    [view, pending.codes, pending.removedCodes],
  )
  return {
    entries,
    add(item: Entry) {
      const next = { ...pending, codes: [...pending.codes, item] }
      return unsaved.commit('code addition', next)
    },
    remove(code: string) {
      const uses = codeUses(code, view.days, pending.cells)
      if (uses)
        return notify(
          'warning',
          'It is used on ' +
            uses +
            (uses === 1 ? ' day' : ' days') +
            '. Clear those days first.',
          'Code ' + code + ' is in use',
        )
      const added = pending.codes.some((c) => c.code === code)
      const next = added
        ? { ...pending, codes: pending.codes.filter((c) => c.code !== code) }
        : { ...pending, removedCodes: [...pending.removedCodes, code] }
      unsaved.commit('code deletion', next)
    },
  }
}
