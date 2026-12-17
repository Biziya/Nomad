import type { Change } from '../components/Review'
import type { PersonValues, RosterChangeSet } from '../shared/api'
import type { Roster, Unit, Worker } from '../team/team'

/** One rename as the manager made it; Department is the team's department at that moment. */
export type RenameRecord = {
  kind: 'department' | 'team'
  department: string
  from: string
  to: string
}

const unitKey = (department: string, name: string) =>
  department + '\u0000' + name
const isSaved = (id: string) => /^\d+$/.test(id)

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
        [...teams].map(([key, origin]) => {
          const [department, name] = key.split('\u0000')
          return [
            unitKey(department === r.from ? r.to : department, name),
            origin,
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

export const values = (w: Worker): PersonValues => ({
  department: w.department,
  team: w.team,
  surname: w.surname,
  givenName: w.givenName,
  registerNo: w.register,
  workPhone: w.phone || null,
  roster: w.roster || null,
  cycleStart: w.cycleStart || null,
})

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
        (['surname', 'givenName', 'register', 'phone'] as const).every(
          (k) => w[k] === was[k],
        ) &&
        (w.roster || '') === (was.roster || '') &&
        (w.cycleStart || '') === (was.cycleStart || '')
      return same
        ? []
        : [{ id: Number(w.id), before: values(was), after: values(w) }]
    }),
  }
}

/** Rows to mark as unsaved in the grid: new people (by key) and edited ones. */
export function touchedPeople(set: RosterChangeSet) {
  return new Set([
    ...set.newEmployees.map((e) => e.key),
    ...set.employeeEdits.map((e) => String(e.id)),
  ])
}

export function rosterCount(set: RosterChangeSet) {
  return (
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

const unitText = (p: PersonValues) => p.department + ' / ' + p.team
const nameText = (p: PersonValues) =>
  p.surname + (p.surname.endsWith('.') ? '' : ' ') + p.givenName

/** The team a person's current team was called before this save's renames. */
function unitBefore(set: RosterChangeSet, p: PersonValues) {
  const team = set.renames.find(
    (r) =>
      r.kind === 'team' && r.department === p.department && r.to === p.team,
  )
  const department = set.renames.find(
    (r) => r.kind === 'department' && r.to === p.department,
  )
  return (department?.from ?? p.department) + ' / ' + (team?.from ?? p.team)
}

/** Review lines for the team part, in the order they are saved. */
export function rosterLines(
  set: RosterChangeSet,
  name: (id: string) => string = (id) => 'Employee ' + id,
): Change[] {
  const fields: [string, (p: PersonValues) => string][] = [
    ['surname', (p) => p.surname],
    ['given name', (p) => p.givenName],
    ['register no.', (p) => p.registerNo],
    ['phone', (p) => p.workPhone ?? ''],
    ['roster', (p) => p.roster ?? ''],
    ['cycle start', (p) => p.cycleStart ?? ''],
  ]
  return [
    ...set.departments.map((d) => ({ label: 'New department', after: d })),
    ...set.renames.map((r) => ({
      label:
        r.kind === 'department'
          ? 'Department renamed'
          : 'Team renamed in ' + r.department,
      before: r.from,
      after: r.to,
    })),
    ...set.teams.map((t) => ({
      label: 'New team',
      after: t.department + ' / ' + t.name,
    })),
    ...set.newEmployees.map(({ values: p }) => ({
      label: 'New person ' + nameText(p),
      after: unitText(p) + ' · ' + p.registerNo,
    })),
    ...set.employeeEdits.flatMap((e) => [
      // A team renamed in this save isn't a move; only a real move is listed.
      ...(unitBefore(set, e.after) === unitText(e.before)
        ? []
        : [
            {
              label: nameText(e.before) + ' · team',
              before: unitText(e.before),
              after: unitText(e.after),
            },
          ]),
      ...fields
        .filter(([, get]) => get(e.before) !== get(e.after))
        .map(([field, get]) => ({
          label: nameText(e.before) + ' · ' + field,
          before: get(e.before) || 'Empty',
          after: get(e.after) || 'Empty',
        })),
    ]),
    ...set.restoredEmployees.map((r) => ({
      label: 'Restore ' + name(String(r.id)),
      after: r.department + ' / ' + r.team,
    })),
    ...set.removedEmployees.map(({ before: p }) => ({
      label: 'Remove person ' + nameText(p),
      after: unitText(p) + ' · ' + p.registerNo,
    })),
    ...set.removedTeams.map((t) => ({
      label: 'Delete team',
      after: t.department + ' / ' + t.name,
    })),
    ...set.removedDepartments.map((d) => ({
      label: 'Delete department',
      after: d,
    })),
  ]
}
