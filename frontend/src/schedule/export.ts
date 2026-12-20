import type { Employee } from './groups'
import type { Entry } from '../data'

/** Use the filtered rows, including rows outside the virtual day window. */
export function scheduleExport(
  year: number,
  month: number,
  rows: Employee[],
  days: { index: number }[],
  changes: Record<string, string>,
  entries: Entry[],
  saved: Entry[],
) {
  const colors = new Map(saved.map((e) => [e.code, e.color]))
  return {
    year,
    month: month + 1,
    colors: Object.fromEntries(
      entries
        .filter((e) => colors.get(e.code) !== e.color)
        .map((e) => [e.code, e.color]),
    ),
    rows: rows.map((w) => ({
      id: w.id,
      department: w.department,
      team: w.team,
      jobTitle: w.jobTitle || '—',
      name: w.short,
      workerId: w.workerId || '—',
      phone: w.phone || '—',
      days: days.map(
        (d) => changes[w.id + '-' + d.index] ?? w.days[d.index] ?? '',
      ),
    })),
  }
}
