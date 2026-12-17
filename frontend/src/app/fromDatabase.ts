import type {
  ApiCode,
  ApiRoster,
  ApiSchedule,
  BrowserImport,
} from '../shared/api'
import type { Entry } from '../data'
import type { Roster } from '../team/team'

/** What the schedule screen needs, built from the API's answers. */
export type DatabaseView = {
  roster: Roster
  entries: Entry[]
  days: Map<string, string[]>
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
          register: e.registerNo,
          phone: e.workPhone ?? '',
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
    days: new Map(Object.entries(schedule.days)),
  }
}

/**
 * Everything this browser shows today, as one import: each person's
 * base days with the browser's saved edits ("id-dayIndex" keys) applied.
 */
export function toBrowserImport(
  roster: Roster,
  customCodes: Entry[],
  changes: Record<string, string>,
  baseDays: (workerId: string) => readonly string[],
  year: number,
  length: number,
): BrowserImport {
  return {
    year,
    departments: roster.departments,
    teams: roster.teams.map((t) => ({
      department: t.department,
      name: t.name,
    })),
    employees: roster.workers.map((w) => {
      const base = baseDays(w.id)
      return {
        department: w.department,
        team: w.team,
        surname: w.surname,
        givenName: w.givenName,
        registerNo: w.register,
        workPhone: w.phone || null,
        days: Array.from(
          { length },
          (_, i) => changes[w.id + '-' + i] ?? base[i] ?? '',
        ),
      }
    }),
    codes: customCodes.map((c) => ({
      code: c.code,
      nameMn: c.mn,
      nameEn: c.en,
      color: c.color,
    })),
  }
}

/** Counts shown before the user confirms a move. */
export function importSummary(data: BrowserImport) {
  return {
    departments: data.departments.length,
    teams: data.teams.length,
    employees: data.employees.length,
    codes: data.codes.length,
    days: data.employees.reduce(
      (sum, e) => sum + e.days.filter((d) => d).length,
      0,
    ),
  }
}
