import { useMemo } from 'react'
import type { Entry } from '../data'
import type { useHistory } from '../shared/useHistory'
import type { Notify } from '../shared/toasts'
import type { DatabaseView } from './fromDatabase'
import { codeUses } from './pending'
import type { usePending } from './usePending'

/**
 * Adding and deleting shift codes. Both are unsaved changes with undo;
 * a code can only be deleted while no day on screen uses it.
 */
export function useCodeEdits({
  view,
  unsaved,
  history,
  notify,
}: {
  view: DatabaseView
  unsaved: ReturnType<typeof usePending>
  history: ReturnType<typeof useHistory>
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
      const saved = history.commit('code addition', pending, next, unsaved.set)
      if (saved) notify('success', 'Save to keep it.', 'Code added')
      return saved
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
      if (history.commit('code deletion', pending, next, unsaved.set))
        notify('success', 'Save to keep it.', 'Code ' + code + ' deleted')
    },
  }
}
