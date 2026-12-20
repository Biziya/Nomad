import type { PersonValues, RosterChangeSet, RosterOrder } from '../shared/api'
import type { Roster, Unit, Worker } from '../team/team'
// A copy of pending.ts's isSaved: Node's test runner can't follow a runtime import without its extension.
const isSaved = (id: string) => /^\d+$/.test(id)

/** One rename as the manager made it; Department is the team's department at that moment. */
export type RenameRecord = {
  kind: 'department' | 'team'
  department: string
  from: string
  to: string
}

const unitKey = (department: string, name: string) =>
  department + '\u0000' + name

/** The rename a dialog just made, found by position (renames keep order). */
export function renameOf(
  before: Roster,
  after: Roster,
  target: { kind: string; name?: string; unit?: Unit },
): RenameRecord | undefined {
  if (target.kind === 'department' && target.name) {
    const to = after.departments[before.departments.indexOf(target.name)]
    if (to && to !== target.name)
      return { kind: 'department', department: '', from: target.name, to }
  }
  if (target.kind === 'team' && target.unit) {
    const { department, name } = target.unit
    const at = before.teams.findIndex(
      (t) => t.department === department && t.name === name,
    )
    const to = after.teams[at]?.name
    if (to && to !== name) return { kind: 'team', department, from: name, to }
  }
}

/** Where each current department and team came from in the database (none = new). */
function origins(base: Roster, renames: RenameRecord[]) {
  const departments = new Map<string, string>(
    base.departments.map((d) => [d, d]),
  )
  let teams = new Map<string, Unit>(
    base.teams.map((t) => [unitKey(t.department, t.name), t]),
  )
  for (const r of renames) {
    if (r.kind === 'department') {
      const origin = departments.get(r.from)
      departments.delete(r.from)
      if (origin) departments.set(r.to, origin)
      teams = new Map(
        [...teams].map(([key, teamOrigin]) => {
          const [department, name] = key.split('\u0000')
          return [
            unitKey(department === r.from ? r.to : department, name),
            teamOrigin,
          ]
        }),
      )
    } else {
      const origin = teams.get(unitKey(r.department, r.from))
      teams.delete(unitKey(r.department, r.from))
      if (origin) teams.set(unitKey(r.department, r.to), origin)
    }
  }
  return { departments, teams }
}

const values = (w: Worker): PersonValues => ({
  department: w.department,
  team: w.team,
  surname: w.surname,
  givenName: w.givenName,
  workerId: w.workerId || null,
  workPhone: w.phone || null,
  roster: w.roster || null,
  cycleStart: w.cycleStart || null,
  jobTitle: w.jobTitle || null,
  registerNo: w.registerNo || null,
})

function orderOf(roster: Roster): RosterOrder {
  const people = new Map<string, string[]>()
  for (const w of roster.workers) {
    const key = unitKey(w.department, w.team)
    if (!people.has(key)) people.set(key, [])
    people.get(key)!.push(w.id)
  }
  return {
    departments: roster.departments,
    teams: roster.departments.flatMap((department) =>
      roster.teams
        .filter((t) => t.department === department)
        .map((t) => ({
          ...t,
          people: people.get(unitKey(department, t.name)) ?? [],
        })),
    ),
  }
}

// Removals keep relative order. Newly created items normally append.
function reordered<T>(items: T[], original: T[]) {
  const rank = new Map(original.map((v, i) => [v, i]))
  let last = -1
  return items.some((item) => {
    const i = rank.get(item) ?? original.length
    const changed = i < last
    last = i
    return changed
  })
}

function orderChange(
  base: Roster,
  next: Roster,
  from: ReturnType<typeof origins>,
) {
  const before = orderOf(base)
  const after = orderOf(next)
  const saved = new Set(base.workers.map((w) => w.id))
  if (
    reordered(
      next.departments.map((d) => from.departments.get(d)),
      base.departments,
    )
  )
    return { before, after }
  for (const d of next.departments) {
    const units = next.teams.filter((t) => t.department === d)
    if (
      reordered(
        units.map((t) => from.teams.get(unitKey(d, t.name))),
        base.teams,
      )
    )
      return { before, after }
  }
  for (const team of after.teams) {
    const old = from.teams.get(unitKey(team.department, team.name))
    const previous =
      before.teams.find(
        (t) => t.department === old?.department && t.name === old.name,
      )?.people ?? []
    if (
      reordered(team.people, previous) ||
      team.people.some(
        (id) => isSaved(id) && (!saved.has(id) || !previous.includes(id)),
      )
    )
      return { before, after }
  }
}

/** The team part of a Save: what differs between the database's roster and the screen's. */
export function rosterChanges(
  base: Roster,
  next: Roster | null,
  renames: RenameRecord[],
): RosterChangeSet {
  const empty = {
    departments: [],
    teams: [],
    renames: [],
    newEmployees: [],
    employeeEdits: [],
    removedEmployees: [],
    restoredEmployees: [],
    removedTeams: [],
    removedDepartments: [],
  }
  if (!next) return empty
  const from = origins(base, renames)
  const saved = new Map(base.workers.map((w) => [w.id, w]))
  const kept = new Set(next.workers.map((w) => w.id))
  const units = new Set(next.teams.map((t) => unitKey(t.department, t.name)))
  return {
    order: orderChange(base, next, from),
    // A saved id the database didn't list is a removed person coming back.
    restoredEmployees: next.workers
      .filter((w) => isSaved(w.id) && !saved.has(w.id))
      .map((w) => ({
        id: Number(w.id),
        department: w.department,
        team: w.team,
      })),
    removedEmployees: base.workers
      .filter((w) => !kept.has(w.id))
      .map((w) => ({ id: Number(w.id), before: values(w) })),
    removedTeams: [...from.teams.keys()]
      .filter((key) => !units.has(key))
      .map((key) => {
        const [department, name] = key.split('\u0000')
        return { department, name }
      }),
    removedDepartments: [...from.departments.keys()].filter(
      (d) => !next.departments.includes(d),
    ),
    departments: next.departments.filter((d) => !from.departments.has(d)),
    teams: next.teams
      .filter((t) => !from.teams.has(unitKey(t.department, t.name)))
      .map((t) => ({ department: t.department, name: t.name })),
    renames: [
      ...[...from.departments]
        .filter(([now, was]) => now !== was)
        .map(([now, was]) => ({
          kind: 'department' as const,
          department: '',
          from: was,
          to: now,
        })),
      ...[...from.teams]
        .map(([key, was]) => [key.split('\u0000'), was] as const)
        .filter(([[, now], was]) => now !== was.name)
        .map(([[department, now], was]) => ({
          kind: 'team' as const,
          department,
          from: was.name,
          to: now,
        })),
    ],
    newEmployees: next.workers
      .filter((w) => !isSaved(w.id))
      .map((w) => ({ key: w.id, values: values(w) })),
    employeeEdits: next.workers.flatMap((w) => {
      const was = saved.get(w.id)
      if (!was) return []
      const unit = from.teams.get(unitKey(w.department, w.team))
      const moved =
        unit?.department !== was.department || unit.name !== was.team
      const same =
        !moved &&
        (['surname', 'givenName', 'workerId', 'phone'] as const).every(
          (k) => w[k] === was[k],
        ) &&
        (w.roster || '') === (was.roster || '') &&
        (w.cycleStart || '') === (was.cycleStart || '') &&
        (w.jobTitle || '') === (was.jobTitle || '') &&
        (w.registerNo || '') === (was.registerNo || '')
      return same
        ? []
        : [{ id: Number(w.id), before: values(was), after: values(w) }]
    }),
  }
}

/** Rows to mark as unsaved in the grid: new people (by key) and edited ones. */
export function touchedPeople(set: RosterChangeSet) {
  const before = set.order?.before.teams.flatMap((t) => t.people) ?? []
  const after = set.order?.after.teams.flatMap((t) => t.people) ?? []
  return new Set([
    ...after.filter((id, i) => before[i] !== id),
    ...set.newEmployees.map((e) => e.key),
    ...set.employeeEdits.map((e) => String(e.id)),
  ])
}

export function rosterCount(set: RosterChangeSet) {
  return (
    (set.order ? 1 : 0) +
    set.departments.length +
    set.teams.length +
    set.renames.length +
    set.newEmployees.length +
    set.employeeEdits.length +
    set.removedEmployees.length +
    set.restoredEmployees.length +
    set.removedTeams.length +
    set.removedDepartments.length
  )
}
