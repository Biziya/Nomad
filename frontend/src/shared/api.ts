/** Typed calls to the Nomad API. Every call has a time limit. */
import type {
  TimesheetImportInfo,
  TimesheetPreview,
  TimesheetSaveResult,
} from '../import/timesheet'
import type { Edits } from '../import/edits'
import type { scheduleExport } from '../schedule/export'
import { apiUrl } from './apiBase'

function upload(file: File, fields: Record<string, string> = {}) {
  const form = new FormData()
  form.append('file', file)
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  return form
}

export type ApiRoster = {
  departments: { id: number; name: string; sortOrder: number }[]
  teams: { id: number; departmentId: number; name: string }[]
  employees: {
    id: number
    teamId: number
    surname: string
    givenName: string
    workerId: string | null
    workPhone: string | null
    roster: string | null
    cycleStart: string | null
    jobTitle?: string | null
    registerNo?: string | null
  }[]
}
export type ApiCode = {
  code: string
  nameMn: string
  nameEn: string
  color: string
  sortOrder: number
  /** Saved schedule days using this code, in every year. */
  uses?: number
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
  workerId: string | null
  workPhone: string | null
  roster?: string | null
  cycleStart?: string | null
  jobTitle?: string | null
  registerNo?: string | null
}
/** The team part of a Save; names are as they will be after it. */
export type RosterOrder = {
  departments: string[]
  teams: { department: string; name: string; people: string[] }[]
}
export type RosterChangeSet = {
  order?: { before: RosterOrder; after: RosterOrder }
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
  workerId: string | null
  workPhone: string | null
  department: string
  team: string
  teamActive: boolean
  removedAt: string
  jobTitle?: string | null
  registerNo?: string | null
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
  /** Saved codes edited: code is the saved one, newCode equals it unless renamed. */
  editedCodes: {
    code: string
    newCode: string
    nameMn: string
    nameEn: string
    color: string
  }[]
}
export type SaveResult = {
  cells: number
  codes: number
  people: number
  removed: number
  edited?: number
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

async function responseFor(
  path: string,
  init: RequestInit = {},
  seconds = 15,
): Promise<Response> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      ...init,
      // The API may be on another origin (the server); send the Windows sign-in there too.
      credentials: 'include',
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
  return response
}

async function request<T>(
  path: string,
  init?: RequestInit,
  seconds?: number,
): Promise<T> {
  return (await responseFor(path, init, seconds)).json()
}

export const api = {
  async exportSchedule(body: ReturnType<typeof scheduleExport>) {
    const result = await responseFor(
      '/api/schedule/export',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      60,
    )
    return result.blob()
  },
  roster: () => request<ApiRoster>('/api/roster'),
  removed: () => request<RemovedPerson[]>('/api/roster/removed'),
  /** Removed people → Delete for good: them and their past schedule, straight away. */
  deleteRemoved: (ids: number[]) =>
    request<{ deleted: number }>(
      '/api/roster/removed/delete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      },
      60,
    ),
  codes: () => request<ApiCode[]>('/api/codes'),
  schedule: (year: number) =>
    request<ApiSchedule>('/api/schedule?year=' + year),
  /** Reads a department timesheet with the edits over it and compares it with the database; nothing is saved. */
  previewTimesheet: (file: File, edits: Edits = {}) =>
    request<TimesheetPreview>(
      '/api/import/timesheet/preview',
      { method: 'POST', body: upload(file, { edits: JSON.stringify(edits) }) },
      60,
    ),
  /** Saves the timesheet in one transaction; the server reads the file again and puts the edits over it. */
  saveTimesheet: (file: File, department: string, edits: Edits) =>
    request<TimesheetSaveResult>(
      '/api/import/timesheet',
      {
        method: 'POST',
        body: upload(file, { department, edits: JSON.stringify(edits) }),
      },
      90,
    ),
  lastTimesheet: () =>
    request<{ last: TimesheetImportInfo | null }>('/api/import/timesheet/last'),
  undoTimesheet: (id: number) =>
    request<{ undone: number }>(
      '/api/import/timesheet/' + id + '/undo',
      { method: 'POST' },
      60,
    ),
  /** The blank timesheet, starting on the coming 21st. */
  timesheetTemplateUrl: apiUrl('/api/import/timesheet/template'),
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
