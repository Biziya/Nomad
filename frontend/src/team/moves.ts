import type { Roster, Unit, Worker } from './team'

/** Indexes are final positions among siblings, after removing the source. */
function move<T>(list: T[], item: T, index: number) {
  if (
    !list.includes(item) ||
    index < 0 ||
    index >= list.length ||
    list[index] === item
  )
    return list
  const next = list.filter((v) => v !== item)
  next.splice(index, 0, item)
  return next
}

export function moveDepartment(roster: Roster, name: string, index: number) {
  const departments = move(roster.departments, name, index)
  return departments === roster.departments
    ? roster
    : {
        ...roster,
        departments,
        moves: [...(roster.moves ?? []), { kind: 'department' as const, name }],
      }
}

export function moveTeam(roster: Roster, unit: Unit, index: number) {
  const siblings = roster.teams.filter((t) => t.department === unit.department)
  const team = siblings.find((t) => t.name === unit.name)
  if (!team) return roster
  const next = move(siblings, team, index)
  if (next === siblings) return roster
  let i = 0
  return {
    ...roster,
    moves: [...(roster.moves ?? []), { kind: 'team' as const, unit }],
    teams: roster.teams.map((t) =>
      t.department === unit.department ? next[i++] : t,
    ),
  }
}

export function moveWorkerTo(
  roster: Roster,
  id: string,
  unit: Unit,
  index: number,
) {
  const person = roster.workers.find((w) => w.id === id)
  const destination = findTeam(roster.teams, unit.department, unit.name)
  if (!person || !destination) return roster
  const here = (w: Worker) =>
    w.department === unit.department && w.team === destination.name
  const siblings = roster.workers.filter(here)
  if (here(person) && siblings[index] === person) return roster
  const workers = roster.workers.filter((w) => w !== person)
  const target = workers.filter(here)
  if (index < 0 || index > target.length) return roster
  const at = target[index] ? workers.indexOf(target[index]) : workers.length
  workers.splice(at, 0, {
    ...person,
    department: unit.department,
    team: destination.name,
  })
  return {
    ...roster,
    workers,
    moves: [...(roster.moves ?? []), { kind: 'person' as const, id }],
  }
}

export function findTeam(teams: Unit[], department: string, name: string) {
  return teams.find(
    (t) =>
      t.department === department &&
      t.name.toUpperCase() === name.toUpperCase(),
  )
}
