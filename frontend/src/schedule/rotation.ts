import type { Changes, Employee } from './range'

/** One part of a rotation: a code held for a number of days. */
export type Step = { code: string; days: number }

/** Ready-made rotations; each can be edited before it is applied. */
export const presets: { name: string; steps: Step[] }[] = [
  {
    name: '14/14',
    steps: [
      { code: 'S', days: 14 },
      { code: 'R', days: 14 },
    ],
  },
  {
    name: '14/14 with travel',
    steps: [
      { code: 'R+T', days: 1 },
      { code: 'S', days: 12 },
      { code: 'S+T', days: 1 },
      { code: 'R', days: 14 },
    ],
  },
  {
    name: '5/4 weeks',
    steps: [
      { code: 'S', days: 35 },
      { code: 'R', days: 28 },
    ],
  },
  {
    name: '28/28',
    steps: [
      { code: 'S', days: 28 },
      { code: 'R', days: 28 },
    ],
  },
  {
    name: '21/7',
    steps: [
      { code: 'S', days: 21 },
      { code: 'R', days: 7 },
    ],
  },
]

export const cycleLength = (steps: Step[]) =>
  steps.reduce((sum, s) => sum + s.days, 0)

/** The code on a given day of the cycle (0 = its first day); repeats forever. */
export function codeAt(steps: Step[], position: number) {
  const length = cycleLength(steps)
  let left = ((position % length) + length) % length
  for (const step of steps) {
    if (left < step.days) return step.code
    left -= step.days
  }
  return ''
}

/** A plain-words problem with the steps, or '' when they can be applied. */
export function checkSteps(steps: Step[], known: string[]) {
  if (!steps.length) return 'Add at least one step.'
  for (const [i, s] of steps.entries()) {
    const which = 'Step ' + (i + 1)
    if (!s.code) return which + ': choose a code.'
    if (!known.includes(s.code))
      return which + ': ' + s.code + ' is not a code.'
    if (!Number.isInteger(s.days) || s.days < 1 || s.days > 366)
      return which + ': enter 1 to 366 days.'
  }
  return ''
}

/**
 * The unsaved cells after repeating the steps over days start..end (day
 * indexes of the year) for each person. from says which day of the cycle
 * falls on the start day. Without overwrite, days that already have a code
 * (saved or unsaved) are left alone.
 */
export function rotationCells({
  people,
  cells,
  steps,
  start,
  end,
  from = 0,
  overwrite,
}: {
  people: Employee[]
  cells: Changes
  steps: Step[]
  start: number
  end: number
  from?: number
  overwrite: boolean
}) {
  const next = { ...cells }
  let changed = 0
  for (const person of people) {
    for (let day = start; day <= end; day++) {
      const key = person.id + '-' + day
      const current = cells[key] ?? person.days[day] ?? ''
      if (current && !overwrite) continue
      const code = codeAt(steps, from + day - start)
      if (code === current) continue
      next[key] = code
      changed++
    }
  }
  return { next, changed }
}

/** Days from a "2027-01-16" date to day index `day` of `year` (negative if before). */
export function daysSince(cycleStart: string, year: number, day: number) {
  const [y, m, d] = cycleStart.split('-').map(Number)
  return (Date.UTC(year, 0, 1 + day) - Date.UTC(y, m - 1, d)) / 86400000
}

/**
 * Fill from rosters: like rotationCells, but each person repeats their own
 * steps counted from their own cycle start, so the cycle lines up with the
 * real first site day even when the fill starts mid-cycle or before it.
 */
export function rosterCells({
  people,
  cells,
  year,
  start,
  end,
  overwrite,
}: {
  people: { person: Employee; steps: Step[]; cycleStart: string }[]
  cells: Changes
  year: number
  start: number
  end: number
  overwrite: boolean
}) {
  let next = cells
  let changed = 0
  for (const { person, steps, cycleStart } of people) {
    const result = rotationCells({
      people: [person],
      cells: next,
      steps,
      start,
      end,
      from: daysSince(cycleStart, year, start),
      overwrite,
    })
    next = result.next
    changed += result.changed
  }
  return { next, changed }
}

/**
 * Someone went to site on `day`: how far that is from the planned first
 * site day nearest to it. by < 0 is early, by > 0 late, 0 on plan; planned
 * is that day's index in `year` (it may fall in the year before or after).
 */
export function tripShift(
  cycle: number,
  cycleStart: string,
  year: number,
  day: number,
) {
  const into = ((daysSince(cycleStart, year, day) % cycle) + cycle) % cycle
  return into <= cycle / 2
    ? { by: into, planned: day - into }
    : { by: into - cycle, planned: day - into + cycle }
}
