import { type Roster, displayName } from '../team/team'
import { passes, type Columns, type Filters } from '../shared/columnFilters'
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
              [
                e.name,
                e.workerId,
                e.registerNo ?? '',
                e.phone,
                e.team,
                e.jobTitle ?? '',
              ]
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

export type Employee = ReturnType<
  typeof groupWorkers
>[number]['employees'][number]

/** The Schedule page's filterable columns (useScheduleFilters.ts). */
export const scheduleColumns: Columns<Employee> = {
  department: (e) => e.department,
  team: (e) => e.team,
  jobTitle: (e) => e.jobTitle ?? '',
  name: (e) => e.name,
  workerId: (e) => e.workerId,
}

/** Only the people every column filter lets through, rows numbered again. */
export function filterGroups(
  groups: ReturnType<typeof groupWorkers>,
  filters: Filters,
) {
  if (!Object.keys(filters).length) return groups
  let row = 0
  return groups
    .map((g) => ({
      ...g,
      employees: g.employees.filter((e) => passes(e, scheduleColumns, filters)),
    }))
    .filter((g) => g.employees.length)
    .map((g) => ({
      ...g,
      employees: g.employees.map((e) => ({ ...e, row: row++ })),
    }))
}
