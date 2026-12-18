import type { HistoryEntry } from '../shared/api'

/** "3 Mar" from "2026-03-03". */
export function shortDay(day: string) {
  const date = new Date(day + 'T00:00:00Z')
  return (
    date.getUTCDate() +
    ' ' +
    date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  )
}

/** What a History line says: "A.Altan · 3 Mar: UB → R", or the summary. */
export function historyText(entry: HistoryEntry) {
  if (entry.what !== 'cell' || !entry.day) return entry.summary
  return (
    entry.person +
    ' · ' +
    shortDay(entry.day) +
    ': ' +
    (entry.before || 'Empty') +
    ' → ' +
    (entry.after || 'Empty')
  )
}

/** "CORP\\boss" becomes "boss": the account name without its domain. */
export const shortAccount = (account: string) =>
  account.slice(account.lastIndexOf('\\') + 1)
