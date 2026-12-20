import type { Entry } from '../data'
import type { Pending } from '../app/pending'

/**
 * Settings page code edits, until Save to database. A saved code can be
 * edited (pending.editedCodes, keyed by its saved code) or deleted
 * (pending.removedCodes); a code added since the last save is changed in
 * pending.codes directly. A code in use keeps its name: renaming it would
 * leave saved schedule days pointing at nothing.
 */
type CodeEdits = Pick<Pending, 'codes' | 'removedCodes' | 'editedCodes'>

/** S and R come from the roster formula in the database, so they are always in use. */
export const rosterCodes = ['S', 'R']

/** The codes as the page shows them: saved ones (edited, minus deleted), then new ones. */
export function shownCodes(saved: Entry[], pending: CodeEdits): Entry[] {
  return [
    ...saved
      .filter((e) => !pending.removedCodes.includes(e.code))
      .map((e) => pending.editedCodes[e.code] ?? e),
    ...pending.codes,
  ]
}

/** The saved code a shown code came from; null for one added since the last save. */
export function savedKey(code: string, saved: Entry[], pending: CodeEdits) {
  for (const [key, e] of Object.entries(pending.editedCodes))
    if (e.code === code) return key
  if (pending.codes.some((c) => c.code === code)) return null
  return saved.some((e) => e.code === code) ? code : null
}

const same = (a: Entry, b: Entry) =>
  a.code === b.code && a.mn === b.mn && a.en === b.en && a.color === b.color

/** Pending with the shown code `from` changed to `next`. */
export function withEdit<P extends CodeEdits>(
  pending: P,
  saved: Entry[],
  from: string,
  next: Entry,
): P {
  if (pending.codes.some((c) => c.code === from))
    return {
      ...pending,
      codes: pending.codes.map((c) => (c.code === from ? next : c)),
    }
  const key = savedKey(from, saved, pending)
  const original = saved.find((e) => e.code === key)
  if (!key || !original) return pending
  const editedCodes = { ...pending.editedCodes }
  if (same(original, next)) delete editedCodes[key]
  else editedCodes[key] = next
  return { ...pending, editedCodes }
}

/** Pending with these shown codes deleted. */
export function withoutCodes<P extends CodeEdits>(
  pending: P,
  saved: Entry[],
  codes: string[],
): P {
  let next = pending
  for (const code of codes) {
    const key = savedKey(code, saved, next)
    if (!key) {
      next = { ...next, codes: next.codes.filter((c) => c.code !== code) }
      continue
    }
    const editedCodes = { ...next.editedCodes }
    delete editedCodes[key]
    next = {
      ...next,
      editedCodes,
      removedCodes: [...next.removedCodes, key],
    }
  }
  return next
}

/** Whether a code is in use: by rosters, or on how many schedule days. */
export type Use = { roster: boolean; days: number }

/**
 * A shown code's use: saved days in every year (from the database, by its
 * saved code) or days on screen with unsaved edits, whichever is more.
 */
export function usageOf(
  code: string,
  key: string | null,
  savedUses: Record<string, number>,
  screenDays: number,
): Use {
  return {
    roster: rosterCodes.includes(key ?? code),
    days: Math.max(key ? (savedUses[key] ?? 0) : 0, screenDays),
  }
}

export const inUse = (use: Use) => use.roster || use.days > 0

/** "UB is used on 120 schedule days", "S is used by rosters". */
export function usageText(code: string, use: Use) {
  if (use.roster) return code + ' is used by rosters'
  return (
    code +
    ' is used on ' +
    use.days +
    (use.days === 1 ? ' schedule day' : ' schedule days')
  )
}

export const normalizeCode = (code: string) => code.trim().toUpperCase()

/**
 * What stops saving `code` (already normalized) in the form: blank, wrong
 * characters, taken by another code, or a rename of a code in use. `from` is
 * the shown code being edited; none when adding.
 */
export function codeProblem(
  code: string,
  taken: string[],
  from?: string,
  use?: Use,
) {
  if (!code) return 'Enter a code.'
  if (!/^[A-Z0-9+]{1,5}$/.test(code))
    return 'Use up to 5 letters, numbers or +.'
  if (code === from) return null
  if (taken.includes(code)) return 'This code already exists.'
  if (from && use && inUse(use))
    return (
      usageText(from, use) +
      ", so its code can't be renamed. You can still change Утга, Description and colour."
    )
  return null
}

/** The ticked codes split into those that can go and those in use, which stay. */
export function splitForDelete(codes: string[], use: (code: string) => Use) {
  const kept = codes
    .map((code) => ({ code, use: use(code) }))
    .filter((c) => inUse(c.use))
  return {
    deletable: codes.filter((c) => !kept.some((k) => k.code === c)),
    kept: kept.map((k) => usageText(k.code, k.use)),
  }
}
