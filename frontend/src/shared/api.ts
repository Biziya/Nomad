/** Typed calls to the Nomad API. Every call has a time limit. */
function upload(file: File) {
  const form = new FormData()
  form.append('file', file)
  return form
}

/** A roster row the backend read from a workbook. */
export type RosterRow = {
  row: number
  department: string
  team: string
  surname: string
  givenName: string
  registerNo: string
  workPhone: string
  /** null when the file leaves them out: the person keeps theirs. */
  roster: string | null
  cycleStart: string | null
}
/** A schedule day the backend read; code "" clears the day. */
export type ScheduleCell = { registerNo: string; day: number; code: string }

export type ApiRoster = {
  departments: { id: number; name: string; sortOrder: number }[]
  teams: { id: number; departmentId: number; name: string }[]
  employees: {
    id: number
    teamId: number
    surname: string
    givenName: string
    registerNo: string
    workPhone: string | null
    roster: string | null
    cycleStart: string | null
  }[]
}
export type ApiCode = {
  code: string
  nameMn: string
  nameEn: string
  color: string
  sortOrder: number
}
/**
 * One year: each person's days are their roster with stored exceptions on
 * top; exceptions lists, per person, the day numbers that differ from the roster.
 */
export type ApiSchedule = {
  year: number
  days: Record<string, string[]>
  exceptions?: Record<string, number[]>
}

export type PersonValues = {
  department: string
  team: string
  surname: string
  givenName: string
  registerNo: string
  workPhone: string | null
  roster?: string | null
  cycleStart?: string | null
}
/** The team part of a Save; names are as they will be after it. */
export type RosterChangeSet = {
  departments: string[]
  teams: { department: string; name: string }[]
  renames: {
    kind: 'department' | 'team'
    department: string
    from: string
    to: string
  }[]
  newEmployees: { key: string; values: PersonValues }[]
  employeeEdits: { id: number; before: PersonValues; after: PersonValues }[]
  removedEmployees: { id: number; before: PersonValues }[]
  restoredEmployees: { id: number; department: string; team: string }[]
  removedTeams: { department: string; name: string }[]
  removedDepartments: string[]
}
/** A removed person; teamActive is false when their team was removed too. */
export type RemovedPerson = {
  id: number
  surname: string
  givenName: string
  registerNo: string
  workPhone: string | null
  department: string
  team: string
  teamActive: boolean
  removedAt: string
}
/**
 * One Save: changed cells (day 0 = 1 January), new codes and team changes.
 * A cell for a person added in the same save has employeeId 0 and newKey.
 */
export type ChangeSet = {
  year: number
  cells: {
    employeeId: number
    newKey?: string
    day: number
    before: string
    after: string
  }[]
  codes: { code: string; nameMn: string; nameEn: string; color: string }[]
  roster: RosterChangeSet
  removedCodes: string[]
}
export type SaveResult = {
  cells: number
  codes: number
  people: number
  removed: number
}
export type Conflict = {
  employeeId: number
  day: number
  expected: string
  actual: string
  /** Who saved the value there now, and when (empty if they cleared it). */
  by?: string | null
  at?: string | null
}

/** One line of GET /api/history. */
export type HistoryEntry = {
  at: string
  by: string
  what: 'cell' | 'person' | 'team' | 'department' | 'code'
  employeeId: number | null
  person: string
  day: string | null
  before: string
  after: string
  summary: string
}

/** A failed call, with the API's own explanation when it sent one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly conflicts: Conflict[] = [],
    readonly people: number[] = [],
    /** Plain-word problems found in an uploaded file. */
    readonly problems: string[] = [],
  ) {
    super(message)
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  seconds = 15,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(seconds * 1000),
    })
  } catch {
    throw new ApiError('The API did not answer. Is the backend running?', 0)
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new ApiError(
      problem?.title ?? 'The API answered ' + response.status + '.',
      response.status,
      problem?.conflicts ?? [],
      problem?.people ?? [],
      problem?.problems ?? [],
    )
  }
  return (await response.json()) as T
}

export const api = {
  roster: () => request<ApiRoster>('/api/roster'),
  removed: () => request<RemovedPerson[]>('/api/roster/removed'),
  codes: () => request<ApiCode[]>('/api/codes'),
  schedule: (year: number) =>
    request<ApiSchedule>('/api/schedule?year=' + year),
  /** Reads a roster workbook on the server; nothing is saved. */
  readRoster: (file: File) =>
    request<{ rows: RosterRow[] }>(
      '/api/import/excel/roster',
      { method: 'POST', body: upload(file) },
      60,
    ),
  /** The sheets of a workbook and the month (1–12) each name looks like. */
  excelSheets: (file: File) =>
    request<{ sheets: { name: string; month: number | null }[] }>(
      '/api/import/excel/sheets',
      { method: 'POST', body: upload(file) },
      60,
    ),
  /**
   * Reads one sheet of a schedule workbook as the chosen month (0–11), or,
   * without a sheet, every month sheet. Nothing is saved.
   */
  readSchedule: (
    file: File,
    year: number,
    pick?: { month: number; sheet: string },
  ) =>
    request<{ cells: ScheduleCell[]; skipped: string[] }>(
      '/api/import/excel/schedule?year=' +
        year +
        (pick
          ? '&month=' +
            (pick.month + 1) +
            '&sheet=' +
            encodeURIComponent(pick.sheet)
          : ''),
      { method: 'POST', body: upload(file) },
      60,
    ),
  /** A template; for a schedule with month (0–11), only that month's sheet. */
  templateUrl: (kind: 'roster' | 'schedule', year: number, month?: number) =>
    '/api/import/excel/template?kind=' +
    kind +
    '&year=' +
    year +
    (month === undefined ? '' : '&month=' + (month + 1)),
  /** Saved changes, newest first; month is 0–11. */
  history: (year: number, month?: number, employee?: string) =>
    request<HistoryEntry[]>(
      '/api/history?year=' +
        year +
        (month === undefined ? '' : '&month=' + (month + 1)) +
        (employee ? '&employee=' + encodeURIComponent(employee) : ''),
    ),
  saveChanges: (body: ChangeSet) =>
    request<SaveResult>(
      '/api/changes',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      60,
    ),
}
