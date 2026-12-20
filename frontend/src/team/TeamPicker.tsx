import { Dropdown } from '../components/Dropdown'
import type { Roster, Unit } from './team'

/**
 * Department, then team: where the chosen people go. Picking a department
 * picks its first team, so one pick changes the department and two change both.
 */
export function TeamPicker({
  roster,
  value,
  onChange,
}: {
  roster: Roster
  value: Unit | null
  onChange: (unit: Unit | null) => void
}) {
  const department = value?.department ?? ''
  const teams = roster.teams.filter((t) => t.department === department)
  return (
    <span className="team-picker">
      <Dropdown
        className="w-[150px]"
        label="Department to move to"
        value={department}
        placeholder="Department"
        options={roster.departments.map((d) => ({ value: d }))}
        onChange={(d) => {
          const first = roster.teams.find((t) => t.department === d)
          onChange(first ?? null)
        }}
      />
      <Dropdown
        className="w-[150px]"
        label="Team to move to"
        value={value?.name ?? ''}
        placeholder="Team"
        disabled={!teams.length}
        options={teams.map((t) => ({ value: t.name }))}
        onChange={(name) => onChange({ department, name })}
      />
    </span>
  )
}
