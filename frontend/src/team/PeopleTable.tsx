import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { ColumnFilter } from '../components/ColumnFilter'
import { valuesFor } from '../shared/columnFilters'
import {
  personColumns,
  personValues,
  type PersonRow,
  type TableState,
} from './peopleView'

export type { PersonRow } from './peopleView'

/**
 * | Checkbox | Department | Team | Job title | Given name | Surname |
 * Worker ID | Register No | Phone number |, for All workers and Removed
 * people. Every column sorts (click its name) and filters (its funnel).
 * The header checkbox ticks every row shown, or clears them when all are
 * ticked. Clicking a row (not its checkbox) opens it, when onOpen is given.
 */
export function PeopleTable({
  rows,
  searched,
  table,
  ticked,
  set,
  onOpen,
  empty,
  flash,
}: {
  /** The rows shown, after search and filters. */
  rows: PersonRow[]
  /** The rows after search only, for the filter menus. */
  searched: PersonRow[]
  table: TableState
  ticked: Set<string>
  set: (keys: string[], on: boolean) => void
  onOpen?: (key: string) => void
  empty: string
  /** A row to scroll to and highlight, like a worker just added. */
  flash?: string
}) {
  const count = rows.filter((r) => ticked.has(r.key)).length
  const all = rows.length > 0 && count === rows.length
  const head = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (head.current) head.current.indeterminate = count > 0 && !all
  }, [count, all])
  useEffect(() => {
    if (flash)
      document
        .querySelector(`.people-table tr[data-key="${CSS.escape(flash)}"]`)
        ?.scrollIntoView({ block: 'center' })
  }, [flash])
  return (
    <div className="people-table">
      <table>
        <thead>
          <tr>
            <th className="tick">
              <input
                ref={head}
                type="checkbox"
                aria-label={all ? 'Unselect everyone shown' : 'Select everyone shown'}
                checked={all}
                disabled={!rows.length}
                onChange={() =>
                  set(
                    rows.map((r) => r.key),
                    !all,
                  )
                }
              />
            </th>
            {personColumns.map(({ key, label }) => (
              <th
                key={key}
                aria-sort={
                  table.sort?.key === key
                    ? table.sort.down
                      ? 'descending'
                      : 'ascending'
                    : undefined
                }
              >
                <span className="header-cell">
                  <button
                    type="button"
                    className="sort-button"
                    title={'Sort by ' + label}
                    onClick={() => table.sortBy(key)}
                  >
                    {label}
                    {table.sort?.key === key &&
                      (table.sort.down ? <ArrowDown /> : <ArrowUp />)}
                  </button>
                  <ColumnFilter
                    label={label}
                    values={valuesFor(searched, personValues, table.filters, key)}
                    chosen={table.filters[key]}
                    onApply={(chosen) => table.filter(key, chosen)}
                  />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!rows.length && (
            <tr>
              <td colSpan={personColumns.length + 1} className="people-empty">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr
              key={r.key}
              data-key={r.key}
              className={
                (ticked.has(r.key) ? 'ticked ' : '') +
                (onOpen ? 'openable ' : '') +
                (flash === r.key ? 'flash' : '')
              }
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('input')) onOpen?.(r.key)
              }}
            >
              <td
                className="tick"
                onClick={(e) => {
                  // The whole cell ticks, so a near miss never opens the person.
                  e.stopPropagation()
                  if (e.target === e.currentTarget) set([r.key], !ticked.has(r.key))
                }}
              >
                <input
                  type="checkbox"
                  aria-label={'Select ' + r.givenName + ' ' + r.surname}
                  checked={ticked.has(r.key)}
                  onChange={(e) => set([r.key], e.target.checked)}
                />
              </td>
              <td>{r.department}</td>
              <td>
                {r.team}
                {r.note && <small> {r.note}</small>}
              </td>
              <td>{r.jobTitle || '—'}</td>
              <td className="font-semibold">
                {onOpen ? (
                  <button type="button" className="person-link" title="Edit worker">
                    {r.givenName || '—'}
                  </button>
                ) : (
                  r.givenName || '—'
                )}
              </td>
              <td className="font-semibold">{r.surname || '—'}</td>
              <td>{r.workerId}</td>
              <td>{r.registerNo || '—'}</td>
              <td>{r.phone || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
