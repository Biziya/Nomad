import { useState } from 'react'
import {
  applyFilters,
  setFilter,
  sortRows,
  type Columns,
  type Filters,
  type Sort,
} from '../shared/columnFilters'

export type PersonRow = {
  key: string
  department: string
  team: string
  jobTitle: string
  givenName: string
  surname: string
  workerId: string
  registerNo: string
  phone: string
  /** Shown after the team, like "(team removed)". */
  note?: string
}

/** The columns of All workers and Removed people, in order. */
export const personColumns: { key: keyof PersonRow; label: string }[] = [
  { key: 'department', label: 'Department' },
  { key: 'team', label: 'Team' },
  { key: 'jobTitle', label: 'Job title' },
  { key: 'givenName', label: 'Given name' },
  { key: 'surname', label: 'Surname' },
  { key: 'workerId', label: 'Worker ID' },
  { key: 'registerNo', label: 'Register No' },
  { key: 'phone', label: 'Phone number' },
]

export const personValues: Columns<PersonRow> = Object.fromEntries(
  personColumns.map(({ key }) => [key, (r: PersonRow) => r[key] ?? '']),
)

/** Filters and sort of one people table; each tab keeps its own. */
export function useTableState() {
  const [filters, setFilters] = useState<Filters>({})
  const [sort, setSort] = useState<Sort>(null)
  return {
    filters,
    sort,
    filter: (key: string, chosen: string[] | null) =>
      setFilters((f) => setFilter(f, key, chosen)),
    clear: () => setFilters({}),
    /** Click a header: A–Z, then Z–A, then back to the usual order. */
    sortBy: (key: string) =>
      setSort((s) =>
        s?.key !== key ? { key, down: false } : s.down ? null : { key, down: true },
      ),
  }
}
export type TableState = ReturnType<typeof useTableState>

const searchText = (r: PersonRow) =>
  [
    r.givenName + ' ' + r.surname,
    r.surname + ' ' + r.givenName,
    r.workerId,
    r.registerNo,
    r.jobTitle,
    r.phone,
  ]
    .join(' ')
    .toLowerCase()

/**
 * The rows a people table shows: the search box (full name either way round,
 * IDs, job title, phone) AND every column filter, in the chosen sort.
 * `searched` is before the filters, for the filter menus' value lists.
 */
export function peopleView(
  rows: PersonRow[],
  query: string,
  state: Pick<TableState, 'filters' | 'sort'>,
) {
  const words = query.trim().toLowerCase()
  const searched = words
    ? rows.filter((r) => searchText(r).includes(words))
    : rows
  const shown = sortRows(
    applyFilters(searched, personValues, state.filters),
    personValues,
    state.sort,
  )
  return { searched, shown }
}
