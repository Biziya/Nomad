import { useMemo } from 'react'
import type { Entry } from '../data'
import type { Notify } from '../shared/toasts'
import type { DatabaseView } from './fromDatabase'
import { codeUses } from './pending'
import type { usePending } from './usePending'
import {
  savedKey,
  shownCodes,
  usageOf,
  withEdit,
  withoutCodes,
} from '../settings/codeEdits'

/**
 * Adding, editing and deleting shift codes, with undo, until Save to
 * database. A code in use (saved days, days on screen, or a roster code)
 * can't be deleted or renamed; see settings/codeEdits.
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
    () => shownCodes(view.entries, pending),
    [view, pending],
  )
  /** Codes a new or renamed code can't take: shown ones and saved ones. */
  const taken = (from?: string) => {
    const key = from ? savedKey(from, view.entries, pending) : null
    return [...entries, ...view.entries]
      .map((e) => e.code)
      .filter((c) => c !== from && c !== key)
  }
  return {
    entries,
    taken,
    use: (code: string) =>
      usageOf(
        code,
        savedKey(code, view.entries, pending),
        view.uses,
        codeUses(code, view.days, pending.cells),
      ),
    add(item: Entry) {
      const next = { ...pending, codes: [...pending.codes, item] }
      return unsaved.commit('code addition', next)
    },
    edit(from: string, item: Entry) {
      unsaved.commit('code edit', withEdit(pending, view.entries, from, item))
      notify(
        'success',
        from === item.code ? item.code : from + ' is now ' + item.code + '.',
        'Code updated',
      )
    },
    remove(codes: string[]) {
      if (!codes.length) return
      unsaved.commit(
        codes.length === 1 ? 'code deletion' : 'deletion of ' + codes.length + ' codes',
        withoutCodes(pending, view.entries, codes),
      )
      notify(
        'success',
        'Save to database to keep it, or Undo to bring them back.',
        codes.length === 1 ? '1 code deleted' : codes.length + ' codes deleted',
      )
    },
  }
}
