import { memo } from 'react'
import { months } from './calendar'
import { codeStyle } from '../components/Badge'
import { bounds, includes, type Range } from './range'
import type { ScheduleTableProps as Props } from './ScheduleTable'

export function rowRange(range: Range | null, row: number) {
  if (!range) return null
  const { top, bottom } = bounds(range)
  return row >= top && row <= bottom ? range : null
}
type CellProps = Pick<
  Props,
  | 'days'
  | 'lookup'
  | 'changes'
  | 'conflicts'
  | 'exceptions'
  | 'guest'
  | 'month'
  | 'canEdit'
> & {
  employee: Props['groups'][number]['employees'][number]
  selection: Range | null
  drop: Range | null
}
export const DayCells = memo(
  function DayCells({
    days,
    employee,
    month,
    lookup,
    changes,
    conflicts,
    exceptions,
    guest,
    canEdit,
    selection,
    drop,
  }: CellProps) {
    return days.map((d) => {
      const key = employee.id + '-' + d.index
      const code = changes[key] ?? employee.days[d.index]
      const item = lookup[code]
      const label = employee.name + ' · ' + months[month] + ' ' + d.day
      const unsaved = !guest && code !== (employee.days[d.index] ?? '')
      return (
        <td key={key} className={d.css}>
          <button
            className={code.length > 3 ? 'long' : ''}
            style={codeStyle(item?.color)}
            title={item?.en || (canEdit ? 'Assign code' : 'No shift')}
            aria-label={
              label + ' ' + (code || 'Empty') + (unsaved ? ', unsaved' : '')
            }
            data-unsaved={unsaved || undefined}
            data-conflict={(!guest && conflicts.has(key)) || undefined}
            data-exception={exceptions.has(key) || undefined}
            disabled={!canEdit}
            {...(!canEdit
              ? {}
              : {
                  'data-row': employee.row,
                  'data-col': d.day - 1,
                  'aria-pressed': includes(selection, {
                    row: employee.row,
                    col: d.day - 1,
                  }),
                  'data-drop':
                    includes(drop, { row: employee.row, col: d.day - 1 }) ||
                    undefined,
                })}
          >
            {code}
          </button>
        </td>
      )
    })
  },
  (prev, next) => {
    if (
      prev.employee !== next.employee ||
      prev.days !== next.days ||
      prev.month !== next.month ||
      prev.lookup !== next.lookup ||
      prev.guest !== next.guest ||
      prev.canEdit !== next.canEdit ||
      prev.conflicts !== next.conflicts ||
      prev.exceptions !== next.exceptions ||
      prev.selection !== next.selection ||
      prev.drop !== next.drop
    )
      return false
    if (prev.changes === next.changes) return true
    return next.days.every((day) => {
      const key = next.employee.id + '-' + day.index
      return prev.changes[key] === next.changes[key]
    })
  },
)
