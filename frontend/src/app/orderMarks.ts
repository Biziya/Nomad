import type { Roster, Unit } from '../team/team'
import type { RosterChangeSet } from '../shared/api'
export const unitKey = (department: string, name: string) =>
  department + '\u0000' + name
type Origins = { departments: Map<string, string>; teams: Map<string, Unit> }
// Removals keep relative order. Newly created items normally append.
export function reordered<T>(items: T[], original: T[]) {
  const rank = new Map(original.map((v, i) => [v, i]))
  let last = -1
  return items.some((item) => {
    const i = rank.get(item) ?? original.length
    const changed = i < last
    last = i
    return changed
  })
}

// Symbols keep presentation metadata out of the JSON sent to the API.
export const marks = Symbol('order marks')
type Marks = {
  people: Set<string>
  teams: Set<string>
  departments: Set<string>
}
export type Marked = RosterChangeSet & { [marks]?: Marks }

// Compare only surviving siblings. The drag history disambiguates adjacent
// swaps. A move back into the original sequence needs no marker.
function markMoves(
  before: string[],
  after: string[],
  history: string[],
  result: Set<string>,
) {
  const original = new Set(before)
  const keys = after.filter((key) => original.has(key))
  if (!reordered(keys, before)) return
  // Try discarding the oldest moves first. Repeated swaps must use the
  // last time each person or group moved, even after a round trip.
  const present = new Set(keys)
  const candidates = new Set<string>()
  for (const key of history) {
    if (!present.has(key)) continue
    candidates.delete(key)
    candidates.add(key)
  }
  const moved = new Set(candidates)
  for (const key of candidates) {
    moved.delete(key)
    if (
      reordered(
        keys.filter((k) => !moved.has(k)),
        before,
      )
    )
      moved.add(key)
  }
  for (const key of moved) result.add(key)
}

const members = (r: Roster, u: Unit) =>
  r.workers
    .filter((w) => w.department === u.department && w.team === u.name)
    .map((w) => w.id)
export function orderMarks(base: Roster, next: Roster, from: Origins): Marks {
  const result: Marks = {
    people: new Set(),
    teams: new Set(),
    departments: new Set(),
  }
  const history = next.moves ?? []
  const originalTeams = new Map(
    [...from.teams].map(([key, unit]) => [unit, key]),
  )
  const originalDepts = new Map(
    [...from.departments].map(([key, name]) => [name, key]),
  )
  markMoves(
    base.departments.map((d) => originalDepts.get(d) ?? ''),
    next.departments,
    history.filter((m) => m.kind === 'department').map((m) => m.name),
    result.departments,
  )
  const teams = history
    .filter((m) => m.kind === 'team')
    .map((m) => unitKey(m.unit.department, m.unit.name))
  const people = history.filter((m) => m.kind === 'person').map((m) => m.id)
  for (const department of next.departments) {
    const units = next.teams.filter((t) => t.department === department)
    markMoves(
      base.teams
        .filter((t) => t.department === from.departments.get(department))
        .map((t) => originalTeams.get(t) ?? ''),
      units.map((t) => unitKey(department, t.name)),
      teams,
      result.teams,
    )
  }

  for (const team of next.teams) {
    const old = from.teams.get(unitKey(team.department, team.name))
    if (old)
      markMoves(members(base, old), members(next, team), people, result.people)
  }
  return result
}

export function touchedGroups(set: Marked) {
  return {
    teams: new Set([
      ...(set[marks]?.teams ?? []),
      ...set.teams.map((t) => unitKey(t.department, t.name)),
    ]),
    departments: new Set([
      ...(set[marks]?.departments ?? []),
      ...set.departments,
    ]),
  }
}
