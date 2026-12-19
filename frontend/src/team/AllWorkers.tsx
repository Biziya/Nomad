import { useState } from 'react'
import { Search } from 'lucide-react'
import type { EditTarget } from './RosterDialog'
import { PeopleTable, type PersonRow } from './PeopleTable'
import { SelectAll } from './SelectionBar'
import { fullName, type Roster } from './team'
import type { useWorkerSelection } from './useWorkerSelection'

/**
 * All workers: every active worker in one table. Tick people to move them to
 * another department or team, or remove them; click a name to edit it.
 */
export function AllWorkers({
  roster,
  selection,
  edit,
}: {
  roster: Roster
  selection: ReturnType<typeof useWorkerSelection>
  edit: (target: EditTarget) => void
}) {
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()
  const order = new Map(roster.departments.map((d, i) => [d, i]))
  const workers = roster.workers
    .filter(
      (w) =>
        !words ||
        [fullName(w), w.workerId, w.registerNo ?? '', w.jobTitle ?? '', w.phone]
          .join(' ')
          .toLowerCase()
          .includes(words),
    )
    .sort(
      (a, b) =>
        (order.get(a.department) ?? 0) - (order.get(b.department) ?? 0) ||
        a.team.localeCompare(b.team) ||
        fullName(a).localeCompare(fullName(b)),
    )
  const rows: PersonRow[] = workers.map((w) => ({
    key: w.id,
    department: w.department,
    team: w.team,
    jobTitle: w.jobTitle ?? '',
    name: fullName(w),
    workerId: w.workerId,
    registerNo: w.registerNo ?? '',
    phone: w.phone,
  }))
  const shown = rows.map((r) => r.key)
  return (
    <section className="people-list" aria-label="All workers">
      {selection.bar}
      <div className="people-head">
        <label className="people-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Search workers"
            placeholder="Search name, ID, job title or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <small>
          {rows.length} of {roster.workers.length} workers
        </small>
        <SelectAll
          disabled={!rows.length}
          all={() => selection.set(shown, true)}
          none={() => selection.set(shown, false)}
        />
      </div>
      <PeopleTable
        rows={rows}
        ticked={selection.ticked}
        set={selection.set}
        empty={words ? 'No worker matches your search.' : 'No workers yet.'}
        onOpen={(id) => {
          const worker = roster.workers.find((w) => w.id === id)
          if (worker) edit({ kind: 'worker', worker })
        }}
      />
    </section>
  )
}
