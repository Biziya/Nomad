import type { Roster, Unit } from './team'

export function renameDepartment(
  roster: Roster,
  old: string,
  name: string,
): Roster {
  if (
    !name ||
    roster.departments.some(
      (n) => n !== old && n.toUpperCase() === name.toUpperCase(),
    )
  )
    throw Error('Choose a unique department name.')
  const rename = (n: string) => (n === old ? name : n)
  return {
    departments: roster.departments.map(rename),
    teams: roster.teams.map((t) => ({
      ...t,
      department: rename(t.department),
    })),
    workers: roster.workers.map((w) => ({
      ...w,
      department: rename(w.department),
    })),
  }
}

export function renameTeam(roster: Roster, unit: Unit, name: string): Roster {
  if (
    !name ||
    roster.teams.some(
      (t) =>
        t.department === unit.department &&
        t.name !== unit.name &&
        t.name.toUpperCase() === name.toUpperCase(),
    )
  )
    throw Error('Choose a unique team name in this department.')
  return {
    ...roster,
    teams: roster.teams.map((t) =>
      t.department === unit.department && t.name === unit.name
        ? { ...t, name }
        : t,
    ),
    workers: roster.workers.map((w) =>
      w.department === unit.department && w.team === unit.name
        ? { ...w, team: name }
        : w,
    ),
  }
}
