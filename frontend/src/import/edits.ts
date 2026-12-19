/**
 * The user's changes to preview cells, by Excel row. The server puts them
 * over the file's values on every preview and on the save; the uploaded file
 * itself is never changed. Removing a field resets it to the file's value.
 */
export type RowEdit = {
  employeeCode?: string
  name?: string
  jobTitle?: string
  /** Day codes by Excel column letter ("G"). */
  days?: Record<string, string>
}

export type Edits = Record<number, RowEdit>

/** A cell that can be edited: a person field, or a day by column letter. */
export type EditField = 'employeeCode' | 'name' | 'jobTitle' | { day: string }

const isDay = (f: EditField): f is { day: string } => typeof f === 'object'

/** The edited value of a cell, or undefined while it shows the file's value. */
export function editedValue(edits: Edits, row: number, field: EditField) {
  const e = edits[row]
  if (!e) return undefined
  return isDay(field) ? e.days?.[field.day] : e[field]
}

/** Edits with one cell set to a value. */
export function setEdit(
  edits: Edits,
  row: number,
  field: EditField,
  value: string,
): Edits {
  const e = edits[row] ?? {}
  const next: RowEdit = isDay(field)
    ? { ...e, days: { ...e.days, [field.day]: value } }
    : { ...e, [field]: value }
  return { ...edits, [row]: next }
}

/** Edits with one cell back to the file's value; empty rows are dropped. */
export function resetEdit(edits: Edits, row: number, field: EditField): Edits {
  const e = edits[row]
  if (!e) return edits
  const next: RowEdit = { ...e }
  if (isDay(field)) {
    const days = { ...e.days }
    delete days[field.day]
    if (Object.keys(days).length) next.days = days
    else delete next.days
  } else delete next[field]
  const rest = { ...edits }
  if (Object.keys(next).length) rest[row] = next
  else delete rest[row]
  return rest
}

/** How many cells are edited. */
export function editCount(edits: Edits) {
  return Object.values(edits).reduce(
    (n, e) =>
      n +
      (['employeeCode', 'name', 'jobTitle'] as const).filter(
        (k) => e[k] !== undefined,
      ).length +
      Object.keys(e.days ?? {}).length,
    0,
  )
}
