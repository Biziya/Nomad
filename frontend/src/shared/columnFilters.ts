/**
 * Excel-style column filters, used by the People & teams tables and the
 * Schedule page. A filter is the list of values chosen for a column; a
 * column with no filter shows everything. Blank cells count as "(Empty)".
 */
export const EMPTY = '(Empty)'

/** The chosen values for each filtered column. */
export type Filters = Record<string, string[]>

/** How to read each filterable column's value from a row. */
export type Columns<R> = Record<string, (row: R) => string>

export type Sort = { key: string; down: boolean } | null

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export const cellValue = (value: string | undefined | null) =>
  (value ?? '').trim() || EMPTY

/** Does the row pass every filter (except the one for `skip`)? */
export function passes<R>(
  row: R,
  columns: Columns<R>,
  filters: Filters,
  skip?: string,
) {
  return Object.entries(filters).every(
    ([key, chosen]) =>
      key === skip ||
      !columns[key] ||
      chosen.includes(cellValue(columns[key](row))),
  )
}

export const applyFilters = <R>(
  rows: R[],
  columns: Columns<R>,
  filters: Filters,
) => rows.filter((row) => passes(row, columns, filters))

/**
 * The values a column's menu lists: unique, A–Z with "(Empty)" first, from
 * the rows the OTHER filters let through (so with Department = GEOS, the
 * Team menu lists only GEOS teams).
 */
export function valuesFor<R>(
  rows: R[],
  columns: Columns<R>,
  filters: Filters,
  key: string,
) {
  const values = new Set(
    rows
      .filter((row) => passes(row, columns, filters, key))
      .map((row) => cellValue(columns[key](row))),
  )
  return [...values].sort((a, b) =>
    a === EMPTY ? -1 : b === EMPTY ? 1 : collator.compare(a, b),
  )
}

/** Set one column's filter; null (everything chosen) removes it. */
export function setFilter(
  filters: Filters,
  key: string,
  chosen: string[] | null,
): Filters {
  const next = { ...filters }
  if (chosen) next[key] = chosen
  else delete next[key]
  return next
}

/** Rows sorted by one column, A–Z or Z–A; blanks last either way. */
export function sortRows<R>(rows: R[], columns: Columns<R>, sort: Sort) {
  if (!sort || !columns[sort.key]) return rows
  const read = columns[sort.key]
  return [...rows].sort((a, b) => {
    const x = read(a).trim()
    const y = read(b).trim()
    if (!x || !y) return x ? -1 : y ? 1 : 0
    return (sort.down ? -1 : 1) * collator.compare(x, y)
  })
}
