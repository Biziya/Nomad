import type { Employee, groupWorkers } from './groups'
import type { Roster, Unit } from '../team/team'

type Row = { unit: Unit; employee?: Employee; span: number }

// Empty teams need a place for their first worker. These rows never enter
// the shift grid, selection, clipboard or export.
export function scheduleBlocks(
  groups: ReturnType<typeof groupWorkers>,
  roster?: Roster,
) {
  const byDept = new Map(groups.map((g) => [g.name, g]))
  const departments = roster?.departments ?? groups.map((g) => g.name)
  return departments.flatMap((name, index) => {
    const group = byDept.get(name)
    const teams = new Map<string, { unit: Unit; people: Employee[] }>()
    for (const unit of roster?.teams ?? [])
      if (unit.department === name) teams.set(unit.name, { unit, people: [] })
    for (const employee of group?.employees ?? []) {
      if (!teams.has(employee.team))
        teams.set(employee.team, { unit: employee.unit, people: [] })
      teams.get(employee.team)!.people.push(employee)
    }
    const rows: Row[] = []
    for (const { unit, people } of teams.values()) {
      if (!people.length) rows.push({ unit, span: 1 })
      people.forEach((employee, i) =>
        rows.push({ unit, employee, span: i === 0 ? people.length : 0 }),
      )
    }
    return rows.length ? [{ name, index: group?.index ?? index, rows }] : []
  })
}
