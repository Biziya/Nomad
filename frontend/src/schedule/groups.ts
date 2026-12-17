import { departments as sample } from '../data'
import { type Roster, displayName } from '../team/team'
const originalDays = new Map(
  sample.flatMap((g) => g.employees.map((w) => [w.register, w.days] as const)),
)
const blankDays = Array<string>(365).fill('')

/** The days this browser shows for a worker before its saved edits. */
export const sampleDays = (id: string) => originalDays.get(id) ?? blankDays

export function groupWorkers(
  roster: Roster,
  selected: string[],
  query: string,
  daysOf: (id: string) => string[] | undefined,
  /** Days in the year shown, for people with nothing saved yet. */
  length = 365,
) {
  const term = query.trim().toLowerCase()
  const blank = Array<string>(length).fill('')
  let row = 0
  return roster.departments
    .map((name, index) => {
      const employees = roster.teams
        .filter((t) => t.department === name)
        .flatMap((unit) =>
          roster.workers
            .filter((w) => w.department === name && w.team === unit.name)
            .map((worker) => ({
              ...worker,
              worker,
              unit,
              name: displayName(worker),
              days: daysOf(worker.id) ?? blank,
            }))
            .filter((e) =>
              [e.name, e.register, e.phone, e.team]
                .join(' ')
                .toLowerCase()
                .includes(term),
            ),
        )
      return { name, index, employees }
    })
    .filter((g) => selected.includes(g.name) && g.employees.length)
    .map((group) => ({
      ...group,
      employees: group.employees.map((e) => ({ ...e, row: row++ })),
    }))
}
