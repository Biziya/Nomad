import { Pencil } from 'lucide-react'
import { type RefObject } from 'react'
import { months, type monthDays } from './calendar'
import type { groupWorkers } from './groups'
import type { useRange } from './useRange'
import type { useWorkerDrag } from './useWorkerDrag'
import type { EditTarget } from './RosterEditor'
import type { Entry } from './data'
import { codeStyle } from './Badge'
type Props = {
  frame: RefObject<HTMLDivElement | null>
  month: number
  groups: ReturnType<typeof groupWorkers>
  days: ReturnType<typeof monthDays>
  manager: boolean
  guest: boolean
  drag: ReturnType<typeof useWorkerDrag>
  grid: ReturnType<typeof useRange>
  edit: (t: EditTarget) => void
  changes: Record<string, string>
  lookup: Record<string, Entry>
  selected: string[]
}
export function ScheduleTable({
  frame,
  month,
  groups,
  days,
  manager,
  guest,
  drag,
  grid,
  edit,
  changes,
  lookup,
  selected,
}: Props) {
  return (
    <div className="frame" ref={frame} key={month}>
      <table className="schedule">
        <thead>
          <tr>
            <th rowSpan={3} className="dept" aria-label="Department" />
            <th rowSpan={3} className="dept team-col">
              Team
            </th>
            <th rowSpan={3} className="name">
              Employee name
            </th>
            <th rowSpan={3} className="reg">
              Register no.
            </th>
            <th rowSpan={3} className="phone">
              Phone number
            </th>
            <th className="month" colSpan={days.length}>
              {months[month]}
            </th>
          </tr>
          <tr>
            {days.map((d) => (
              <th key={d.day} className={d.css}>
                {d.label}
              </th>
            ))}
          </tr>
          <tr>
            {days.map((d) => (
              <th
                key={d.day}
                aria-current={d.css === 'today' ? 'date' : undefined}
                className={d.css}
              >
                {d.day}
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.name} className={'group' + g.index}>
            {g.employees.map((employee, i) => (
              <tr key={employee.id} {...drag.destination(employee.unit)}>
                {!i && (
                  <th rowSpan={g.employees.length} className="dept">
                    <span>
                      {manager ? (
                        <button
                          className="rename"
                          aria-label={'Rename department ' + g.name}
                          onClick={() =>
                            edit({ kind: 'department', name: g.name })
                          }
                        >
                          {g.name}
                          <Pencil />
                        </button>
                      ) : (
                        g.name
                      )}
                    </span>
                  </th>
                )}
                {g.employees[i - 1]?.team !== employee.team && (
                  <th
                    className="dept team-col"
                    rowSpan={
                      g.employees.filter((w) => w.team === employee.team).length
                    }
                  >
                    <span>
                      {manager ? (
                        <button
                          className="rename"
                          aria-label={
                            'Rename team ' + employee.team + ' in ' + g.name
                          }
                          onClick={() =>
                            edit({ kind: 'team', unit: employee.unit })
                          }
                        >
                          {employee.team}
                          <Pencil />
                        </button>
                      ) : (
                        employee.team
                      )}
                    </span>
                  </th>
                )}
                <th className="name" title={employee.name}>
                  {manager ? (
                    <button
                      className="rename"
                      {...drag.source(employee)}
                      aria-label={'Edit worker ' + employee.name}
                      onClick={() =>
                        edit({
                          kind: 'worker',
                          worker: employee.worker,
                        })
                      }
                    >
                      <span>{employee.name}</span>
                      <Pencil />
                    </button>
                  ) : (
                    employee.name
                  )}
                </th>
                <td className="reg">{employee.register}</td>
                <td className="phone" title={employee.phone}>
                  {employee.phone || '—'}
                </td>
                {days.map((d) => {
                  const key = employee.id + '-' + d.index
                  const code = changes[key] ?? employee.days[d.index]
                  const item = lookup[code]
                  const label =
                    employee.name + ' · ' + months[month] + ' ' + d.day
                  return (
                    <td key={key} className={d.css}>
                      <button
                        className={code.length > 3 ? 'long' : ''}
                        style={codeStyle(item?.color)}
                        title={item?.en || (guest ? 'No shift' : 'Assign code')}
                        aria-label={label + ' ' + (code || 'Empty')}
                        disabled={guest}
                        {...(guest
                          ? {}
                          : grid.props({
                              row: employee.row,
                              col: d.day - 1,
                            }))}
                      >
                        {code}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {!groups.length && (
        <p className="empty">
          {selected.length
            ? 'No employees match your filters.'
            : 'Choose a department to see its schedule.'}
        </p>
      )}
    </div>
  )
}
