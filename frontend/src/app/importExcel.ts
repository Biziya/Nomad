import type { RosterRow, ScheduleCell } from '../shared/api'
import type { Roster, Worker } from '../team/team'

const upper = (s: string) => s.toUpperCase()

/**
 * The team after a roster file: an existing register number updates that
 * person, a new one adds a person; departments and teams are matched
 * ignoring case and created when missing.
 */
export function importRoster(roster: Roster, rows: RosterRow[]) {
  const departments = [...roster.departments]
  const teams = [...roster.teams]
  const workers = [...roster.workers]
  let added = 0
  let updated = 0
  for (const row of rows) {
    let department = departments.find((d) => upper(d) === upper(row.department))
    if (!department) departments.push((department = row.department))
    let team = teams.find(
      (t) => t.department === department && upper(t.name) === upper(row.team),
    )
    if (!team) teams.push((team = { department, name: row.team }))
    const values: Omit<Worker, 'id'> = {
      department,
      team: team.name,
      surname: row.surname,
      givenName: row.givenName,
      register: row.registerNo,
      phone: row.workPhone,
      // A row without a roster leaves the person's roster as it is.
      ...(row.roster
        ? { roster: row.roster, cycleStart: row.cycleStart ?? '' }
        : {}),
    }
    const at = workers.findIndex((w) => upper(w.register) === row.registerNo)
    if (at < 0) {
      workers.push({ id: crypto.randomUUID(), ...values })
      added++
    } else if (
      (Object.keys(values) as (keyof typeof values)[]).some(
        (k) => (workers[at][k] ?? '') !== (values[k] ?? ''),
      )
    ) {
      workers[at] = { ...workers[at], ...values }
      updated++
    }
  }
  return {
    next: { departments, teams, workers } as Roster,
    added,
    updated,
    unchanged: rows.length - added - updated,
  }
}

/**
 * The unsaved cells after a schedule file, which overwrites: each day the
 * file lists becomes its code, or empty. Only real changes are kept.
 */
export function importSchedule(
  workers: Worker[],
  base: (workerId: string) => readonly string[] | undefined,
  cells: Record<string, string>,
  file: ScheduleCell[],
) {
  const ids = new Map(workers.map((w) => [upper(w.register), w.id]))
  const next = { ...cells }
  const people = new Set<string>()
  let changed = 0
  for (const cell of file) {
    const id = ids.get(cell.registerNo)
    if (!id) continue
    const key = id + '-' + cell.day
    if ((next[key] ?? base(id)?.[cell.day] ?? '') === cell.code) continue
    next[key] = cell.code
    people.add(id)
    changed++
  }
  return { next, changed, people: people.size, ids: [...people] }
}
