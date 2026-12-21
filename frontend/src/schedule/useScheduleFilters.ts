import { useEffect, useState } from 'react'
import { setFilter, valuesFor, type Filters } from '../shared/columnFilters'
import type { Worker } from '../team/team'
import { restoreNames, scheduleColumns, type Employee } from './groups'

const key = 'nomad.scheduleFilters'

function stored(): Filters {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved)
      ? saved
      : {}
  } catch {
    return {}
  }
}

/**
 * The Schedule page's column filters (Department, Team, Job title, Employee
 * name, Worker ID). They hide people, never days, and stay in sessionStorage,
 * so going to another page (or reloading) keeps them.
 */
export function useScheduleFilters(workers: Worker[]) {
  const [filters, setFilters] = useState<Filters>(() =>
    restoreNames(stored(), workers),
  )
  useEffect(() => {
    if (Object.keys(filters).length)
      sessionStorage.setItem(key, JSON.stringify(filters))
    else sessionStorage.removeItem(key)
  }, [filters])
  return {
    filters,
    filter: (column: string, chosen: string[] | null) =>
      setFilters((f) => setFilter(f, column, chosen)),
    clear: () => setFilters({}),
  }
}

/** The filters plus the people they choose from, for the header menus. */
export function scheduleFilters(
  state: ReturnType<typeof useScheduleFilters>,
  people: Employee[],
  reset: () => void,
) {
  return {
    filters: state.filters,
    active: Object.keys(state.filters).length > 0,
    values: (column: string) =>
      valuesFor(people, scheduleColumns, state.filters, column),
    // Rows move when people are hidden, so a cell selection would point elsewhere.
    filter: (column: string, chosen: string[] | null) => {
      reset()
      state.filter(column, chosen)
    },
    clear: () => {
      reset()
      state.clear()
    },
  }
}
export type ScheduleFilters = ReturnType<typeof scheduleFilters>
