import { useEffect, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import type { Notify } from '../shared/toasts'
import type { EditTarget } from './RosterDialog'
import { PeopleTable } from './PeopleTable'
import { AddWorkerDialog } from './AddWorkerDialog'
import { peopleView, type PersonRow, type TableState } from './peopleView'
import type { Roster, Worker } from './team'
import type { useWorkerSelection } from './useWorkerSelection'

const personRow = (w: Worker): PersonRow => ({
  key: w.id,
  department: w.department,
  team: w.team,
  jobTitle: w.jobTitle ?? '',
  givenName: w.givenName,
  surname: w.surname,
  workerId: w.workerId,
  registerNo: w.registerNo ?? '',
  phone: w.phone,
})

/**
 * All workers: every active worker in one table, with search, column
 * filters and sorting. Tick people to move them to another department or
 * team, or remove them; click a row to edit it; "+ Add new worker" adds one.
 */
export function AllWorkers({
  roster,
  selection,
  edit,
  table,
  apply,
  current,
  notify,
}: {
  roster: Roster
  selection: ReturnType<typeof useWorkerSelection>
  edit: (target: EditTarget) => void
  table: TableState
  apply: (batch: Roster, message: string) => boolean
  current: string
  notify: Notify
}) {
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [flash, setFlash] = useState<string>()
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => setFlash(undefined), 4000)
    return () => clearTimeout(timer)
  }, [flash])

  const order = new Map(roster.departments.map((d, i) => [d, i]))
  const rows = [...roster.workers]
    .sort(
      (a, b) =>
        (order.get(a.department) ?? 0) - (order.get(b.department) ?? 0) ||
        a.team.localeCompare(b.team) ||
        a.surname.localeCompare(b.surname) ||
        a.givenName.localeCompare(b.givenName),
    )
    .map(personRow)
  const { searched, shown } = peopleView(rows, query, table)
  const filtered = Object.keys(table.filters).length > 0

  function added(worker: Worker) {
    setFlash(worker.id)
    const visible = peopleView([personRow(worker)], query, table).shown.length
    if (visible)
      notify('success', 'Save to database to keep it.', 'Worker added')
    else
      notify(
        'warning',
        'Your search or filters hide ' + worker.givenName + '.',
        'Worker added',
        {
          label: 'Clear filters',
          run: () => {
            setQuery('')
            table.clear()
            setFlash(worker.id)
          },
        },
      )
  }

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
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <small>
          {shown.length} of {roster.workers.length} workers
        </small>
        {filtered && (
          <button type="button" className="clear-filters" onClick={table.clear}>
            Clear all filters
          </button>
        )}
        <button
          type="button"
          className="add-worker-button"
          onClick={() => setAdding(true)}
        >
          <Plus /> Add new worker
        </button>
      </div>
      <PeopleTable
        rows={shown}
        searched={searched}
        table={table}
        ticked={selection.ticked}
        set={selection.set}
        flash={flash}
        empty={
          query || filtered
            ? 'No worker matches your search or filters.'
            : 'No workers yet.'
        }
        onOpen={(id) => {
          const worker = roster.workers.find((w) => w.id === id)
          if (worker) edit({ kind: 'worker', worker })
        }}
      />
      {adding && (
        <AddWorkerDialog
          roster={roster}
          current={current}
          apply={apply}
          close={(worker) => {
            setAdding(false)
            if (worker) added(worker)
          }}
        />
      )}
    </section>
  )
}
