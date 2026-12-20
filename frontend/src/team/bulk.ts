import type { RemovedPerson } from '../shared/api'
import type { Roster, Unit, Worker } from './team'

// Copies of team.ts helpers: Node's test runner can't follow a runtime import without its extension.
const findTeam = (teams: Unit[], department: string, name: string) =>
  teams.find((t) => t.department === department && t.name.toUpperCase() === name.toUpperCase())
const fullName = (p: { surname: string; givenName: string }) =>
  (p.surname + ' ' + p.givenName).trim()

/** "GEOS / GEOLOGY": how a team is named in pickers and reviews. */
export const unitLabel = (u: Unit) => u.department + ' / ' + u.name

/** Moves the chosen workers into one team; their shifts stay the same. */
export function moveWorkers(roster: Roster, ids: string[], unit: Unit): Roster {
  const team = findTeam(roster.teams, unit.department, unit.name)
  if (!team) throw Error('That team no longer exists. Choose another team.')
  const chosen = new Set(ids)
  const moving = roster.workers.filter((w) => chosen.has(w.id))
  if (!moving.length) throw Error('Choose the people to move.')
  if (moving.every((w) => w.department === team.department && w.team === team.name))
    throw Error('They are all in ' + unitLabel(team) + ' already.')
  return {
    ...roster,
    workers: roster.workers.map((w) =>
      chosen.has(w.id) ? { ...w, department: team.department, team: team.name } : w,
    ),
  }
}

/** Takes the chosen workers off their teams; once saved they are archived, not deleted. */
export function removeWorkers(roster: Roster, ids: string[]): Roster {
  const chosen = new Set(ids)
  if (!roster.workers.some((w) => chosen.has(w.id)))
    throw Error('Choose the people to remove.')
  return { ...roster, workers: roster.workers.filter((w) => !chosen.has(w.id)) }
}

/** A removed person as a worker again, in the given team. */
export const restoredWorker = (p: RemovedPerson, unit: Unit): Worker => ({
  id: String(p.id),
  department: unit.department,
  team: unit.name,
  surname: p.surname,
  givenName: p.givenName,
  workerId: p.workerId ?? '',
  registerNo: p.registerNo ?? '',
  phone: p.workPhone ?? '',
  jobTitle: p.jobTitle ?? '',
})

/**
 * Restore to old team: the people whose old team still exists go back to it;
 * the others are returned in `homeless`, to be restored to a team you pick.
 */
export function restoreToOldTeams(roster: Roster, people: RemovedPerson[]) {
  const back: Worker[] = []
  const homeless: RemovedPerson[] = []
  for (const p of people) {
    const team = p.teamActive && findTeam(roster.teams, p.department, p.team)
    if (team) back.push(restoredWorker(p, team))
    else homeless.push(p)
  }
  return { back, homeless }
}

/** Names for a review: up to 6, then "and N more". */
export function nameList(people: { surname: string; givenName: string }[]) {
  const names = people.map(fullName)
  return names.length > 6
    ? names.slice(0, 6).join(', ') + ' and ' + (names.length - 6) + ' more'
    : names.join(', ')
}
