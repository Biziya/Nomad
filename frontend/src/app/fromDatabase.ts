import type { ApiCode, ApiRoster, ApiSchedule } from '../shared/api'
import type { Entry } from '../data'
import type { Roster } from '../team/team'

/** What the schedule screen needs, built from the API's answers. */
export type DatabaseView = {
  roster: Roster
  entries: Entry[]
  /** Saved schedule days per code, in every year. */
  uses: Record<string, number>
  days: Map<string, string[]>
  /** Days ("id-day") that differ from the person's roster. */
  exceptions: Set<string>
}

export function toView(
  roster: ApiRoster,
  codes: ApiCode[],
  schedule: ApiSchedule,
): DatabaseView {
  const departments = new Map(roster.departments.map((d) => [d.id, d.name]))
  const teams = new Map(
    roster.teams.map((t) => [
      t.id,
      { department: departments.get(t.departmentId) ?? '', name: t.name },
    ]),
  )
  return {
    roster: {
      departments: roster.departments.map((d) => d.name),
      teams: [...teams.values()],
      workers: roster.employees.map((e) => {
        const unit = teams.get(e.teamId)
        return {
          id: String(e.id),
          department: unit?.department ?? '',
          team: unit?.name ?? '',
          surname: e.surname,
          givenName: e.givenName,
          workerId: e.workerId ?? '',
          registerNo: e.registerNo ?? '',
          phone: e.workPhone ?? '',
          jobTitle: e.jobTitle ?? '',
          roster: e.roster ?? '',
          cycleStart: e.cycleStart ?? '',
        }
      }),
    },
    entries: codes.map((c) => ({
      code: c.code,
      mn: c.nameMn,
      en: c.nameEn,
      color: c.color,
    })),
    uses: Object.fromEntries(codes.map((c) => [c.code, c.uses ?? 0])),
    days: new Map(Object.entries(schedule.days)),
    exceptions: new Set(
      Object.entries(schedule.exceptions ?? {}).flatMap(([id, list]) =>
        list.map((day) => id + '-' + day),
      ),
    ),
  }
}
