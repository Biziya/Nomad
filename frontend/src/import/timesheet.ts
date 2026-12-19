/**
 * The department timesheet import, as the API answers it, and the plain
 * helpers the Import page uses: the summary line, the saved message, colours
 * by code type and whether Save to database is allowed.
 */

export type TimesheetProblem = {
  level: 'error' | 'warning'
  message: string
  sheet: string
  /** Excel row; otherRow is the other row of a pair (a duplicate code's first use). */
  row: number | null
  column: string | null
  date: string | null
  value: string | null
  otherRow: number | null
}

export type TimesheetDay = {
  date: string
  weekday: string
  column: string
  weekend: boolean
  /** Inside the part the allowance columns count. */
  counted: boolean
}

export type PersonStatus = 'new' | 'update' | 'same' | 'skip' | 'error'

export type PreviewPerson = {
  row: number
  employeeCode: string
  fullName: string
  givenName: string
  surname: string
  checkName: boolean
  jobTitle: string
  status: PersonStatus
  id: number | null
  changes: string[]
  codes: string[]
  appTotals: number[]
  fileTotals: (number | null)[]
  department: string | null
  team: string | null
}

export type CodeType = 'work' | 'site' | 'leave' | 'sick' | 'travel' | 'unknown'

export type PreviewCode = {
  code: string
  nameMn: string
  nameEn: string
  type: CodeType
  status: 'new' | 'updated' | 'same' | 'kept' | 'unknown'
  color: string
}

export type TimesheetPreview = {
  fileName: string
  sheet: string
  first: string
  last: string
  countedLast: string
  department: string | null
  departments: string[]
  days: TimesheetDay[]
  people: PreviewPerson[]
  codes: PreviewCode[]
  allowances: string[]
  problems: TimesheetProblem[]
  counts: {
    people: number
    new: number
    update: number
    same: number
    skipped: number
    errors: number
    warnings: number
    days: number
  }
}

export type TimesheetSaveResult = {
  id: number
  first: string
  last: string
  people: number
  added: number
  updated: number
  unchanged: number
  skipped: number
  days: number
  warnings: number
}

export type TimesheetImportInfo = TimesheetSaveResult & {
  fileName: string
  sheet: string
  department: string
  importedBy: string
  importedAt: string
  canUndo: boolean
}

/** A "Check name" row's split, by employee code. */
export type NameFixes = Record<string, { givenName: string; surname: string }>

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

/** "21 Nov 2026". */
export function showDate(iso: string) {
  const { y, m, d } = parts(iso)
  return d + ' ' + months[m - 1] + ' ' + y
}

/** "21 Nov – 31 Dec 2026", with both years when they differ. */
export function period(first: string, last: string) {
  const a = parts(first)
  const b = parts(last)
  return (
    (a.y === b.y ? a.d + ' ' + months[a.m - 1] : showDate(first)) +
    ' – ' +
    showDate(last)
  )
}

const plural = (n: number, one: string, many = one + 's') =>
  n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many)

/** "GEOS · 21 Nov – 31 Dec 2026 (41 days) · 57 people (50 update, 5 new, 2 skipped) · 3 warnings · 1 error". */
export function summaryLine(p: TimesheetPreview, department: string) {
  const c = p.counts
  const existing = c.update + c.same
  const blocked = c.people - existing - c.new - c.skipped
  const split = [
    existing && existing + ' update',
    c.new && c.new + ' new',
    c.skipped && c.skipped + ' skipped',
    blocked && blocked + ' with errors',
  ].filter(Boolean)
  return [
    department || 'No department',
    period(p.first, p.last) + ' (' + plural(p.days.length, 'day') + ')',
    plural(c.people, 'person', 'people') +
      (split.length ? ' (' + split.join(', ') + ')' : ''),
    plural(c.warnings, 'warning'),
    plural(c.errors, 'error'),
  ].join(' · ')
}

/** The success toast after a save. */
export function savedMessage(r: TimesheetSaveResult) {
  return (
    'Timesheet ' +
    period(r.first, r.last) +
    ' saved — ' +
    plural(r.people, 'person', 'people') +
    ', ' +
    plural(r.days, 'day entry', 'day entries')
  )
}

/** A name fix counts once both parts are filled in. */
const fixed = (fixes: NameFixes, code: string) =>
  !!fixes[code]?.givenName.trim() && !!fixes[code]?.surname.trim()

/**
 * The errors that still block Save to database: all of them, except a
 * missing given name or surname the user has now typed in the preview.
 */
export function blockingErrors(p: TimesheetPreview, fixes: NameFixes) {
  const nameOnly = new Set(
    p.people
      .filter(
        (x) =>
          (!x.givenName || !x.surname) &&
          x.employeeCode &&
          fixed(fixes, x.employeeCode),
      )
      .map((x) => x.row),
  )
  return p.problems.filter(
    (x) =>
      x.level === 'error' &&
      !(x.row !== null && nameOnly.has(x.row) && x.otherRow === null),
  )
}

/** The fixes worth sending: complete ones, trimmed. */
export function cleanFixes(fixes: NameFixes): NameFixes {
  return Object.fromEntries(
    Object.entries(fixes)
      .filter(([code]) => fixed(fixes, code))
      .map(([code, f]) => [
        code,
        { givenName: f.givenName.trim(), surname: f.surname.trim() },
      ]),
  )
}

/** The cell a problem points at, so the grid can scroll to it and mark it. */
export function problemTarget(x: TimesheetProblem) {
  return x.row === null ? null : { row: x.row, column: x.column }
}

/** Background for a day cell, by the kind of day its code means. */
export function codeColor(code: string, codes: Map<string, PreviewCode>) {
  if (!code) return undefined
  return codes.get(code)?.color ?? '#d9d9d9'
}

export const typeNames: Record<CodeType, string> = {
  work: 'Work',
  site: 'Site',
  leave: 'Leave and rest',
  sick: 'Sick',
  travel: 'Travel',
  unknown: 'Unknown',
}
