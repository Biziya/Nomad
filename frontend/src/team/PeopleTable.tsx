export type PersonRow = {
  key: string
  department: string
  team: string
  jobTitle: string
  name: string
  workerId: string
  registerNo: string
  phone: string
  /** Shown after the team, like "(team removed)". */
  note?: string
}

const columns = [
  'Department',
  'Team',
  'Job title',
  'Full name',
  'Worker ID',
  'Register No',
  'Phone number',
]

/**
 * | Checkbox | Department | Team | Job title | Full name | Worker ID |
 * | Register No | Phone number |, for All workers and Removed people.
 * Clicking a row (not its checkbox) opens it, when onOpen is given.
 */
export function PeopleTable({
  rows,
  ticked,
  set,
  onOpen,
  empty,
}: {
  rows: PersonRow[]
  ticked: Set<string>
  set: (keys: string[], on: boolean) => void
  onOpen?: (key: string) => void
  empty: string
}) {
  const all = rows.length > 0 && rows.every((r) => ticked.has(r.key))
  return (
    <div className="people-table">
      <table>
        <thead>
          <tr>
            <th className="tick">
              <input
                type="checkbox"
                aria-label="Select everyone shown"
                checked={all}
                disabled={!rows.length}
                onChange={(e) =>
                  set(
                    rows.map((r) => r.key),
                    e.target.checked,
                  )
                }
              />
            </th>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!rows.length && (
            <tr>
              <td colSpan={columns.length + 1} className="people-empty">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr
              key={r.key}
              className={
                (ticked.has(r.key) ? 'ticked ' : '') + (onOpen ? 'openable' : '')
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
                  aria-label={'Select ' + r.name}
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
                    {r.name}
                  </button>
                ) : (
                  r.name
                )}
              </td>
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
