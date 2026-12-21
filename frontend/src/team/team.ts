import { findTeam } from './moves.ts'
export { findTeam }
/** Rows of cells, as typed into the team forms. */
export type SheetData = unknown[][]

export type Worker = {
  id: string
  team: string
  department: string
  surname: string
  givenName: string
  /** The company code, like AMNS062 or INTERN-0001. */
  workerId: string
  /** Register No: "" or 10 capitals and digits, like УБ90010112. */
  registerNo?: string
  /** Work phone: "" or 8 digits (older numbers may differ until edited). */
  phone: string
  jobTitle?: string
  /** "14/14", "5/4" or "" (none); cycleStart "2027-01-16" goes with it. */
  roster?: string
  cycleStart?: string
}
export type Unit = { department: string; name: string }
export type Move =
  | { kind: 'person'; id: string }
  | { kind: 'department'; name: string }
  | { kind: 'team'; unit: Unit }
export type Roster = {
  moves?: Move[]
  departments: string[]
  teams: Unit[]
  workers: Worker[]
}
const defaultTeam = 'General'
export const displayName = (w: Worker) =>
  w.surname + (w.surname.endsWith('.') ? '' : ' ') + w.givenName
/** The schedule shows the given name followed by the surname initial. */
export function shortName(w: Pick<Worker, 'surname' | 'givenName'>) {
  const given = w.givenName.trim()
  const initial = Array.from(w.surname.trim())[0]?.toUpperCase()
  return initial && given ? given + '.' + initial : given || w.surname.trim()
}
/** Full name as written: "BATBAATAR Munkh-Erdene". */
export const fullName = (w: Pick<Worker, 'surname' | 'givenName'>) =>
  (w.surname + ' ' + w.givenName).trim()
/** A register number is empty or 10 capitals (Latin or Mongolian) and digits. */
export const registerNoProblem = (number: string) =>
  !number || /^[0-9A-ZА-ЯЁӨҮ]{10}$/.test(number.toUpperCase())
    ? ''
    : 'Enter the Register No as 10 letters and digits, like УБ90010112.'
/** A work phone is empty or exactly 8 digits. */
export const phoneProblem = (phone: string) =>
  !phone || /^\d{8}$/.test(phone)
    ? ''
    : 'Enter the phone as 8 digits, like 99112233.'

export function mergeRoster(
  roster: Roster,
  batch: Roster,
  below?: string,
): Roster {
  if (
    batch.departments.some(
      (name) => !batch.teams.some((t) => t.department === name),
    )
  )
    throw Error('Each new department needs a team.')
  const departments = [...roster.departments]
  const index =
    below === undefined ? departments.length : departments.indexOf(below) + 1
  if (!index && below !== undefined) throw Error('Department no longer exists.')
  departments.splice(index, 0, ...batch.departments)
  return {
    ...roster,
    departments,
    teams: [...roster.teams, ...batch.teams],
    workers: [...roster.workers, ...batch.workers],
  }
}

export function moveWorker(roster: Roster, id: string, unit: Unit): Roster {
  if (
    !roster.teams.some(
      (t) => t.department === unit.department && t.name === unit.name,
    )
  )
    throw Error('That team no longer exists. Choose another team.')
  return {
    ...roster,
    workers: roster.workers.map((w) =>
      w.id === id ? { ...w, department: unit.department, team: unit.name } : w,
    ),
  }
}

export { moveWorkerTo, moveDepartment, moveTeam } from './moves.ts'

export const headers = [
  'Department',
  'Surname',
  'Given name',
  'Worker ID',
  'Work phone',
  'Team',
  'Job title',
  'Register No',
]
const normalize = (s: string) => s.toUpperCase().replace(/[\s._-]/g, '')

function workerRegister(
  surname: string,
  givenName: string,
  id: string,
  taken: Set<string>,
  at = '',
  noSurname = false,
) {
  if ((!surname && !noSurname) || !givenName)
    throw Error(at + 'Enter a surname and given name.')
  if (!id) return ''
  const register = id.toUpperCase()
  if (!normalize(register)) throw Error(at + 'Enter a valid worker ID.')
  if (taken.has(normalize(register)))
    throw Error(
      at
        ? at + 'Check the duplicate worker ID ' + register + '.'
        : 'Another worker uses this worker ID.',
    )
  return register
}

export function updateWorker(roster: Roster, worker: Worker, values: string[]) {
  const [
    department,
    surname,
    givenName,
    id,
    phone,
    team,
    jobTitle = '',
    number = '',
  ] = values.map((s) => s.trim())
  const registerNo = number.toUpperCase()
  if (!team || !roster.departments.includes(department))
    throw Error('Fill in the fields marked with *.')
  if (phone !== worker.phone && phoneProblem(phone))
    throw Error(phoneProblem(phone))
  if (registerNoProblem(registerNo)) throw Error(registerNoProblem(registerNo))
  if (
    registerNo &&
    roster.workers.some(
      (w) => w.id !== worker.id && w.registerNo === registerNo,
    )
  )
    throw Error('Another worker uses this Register No.')
  const taken = new Set(
    roster.workers
      .filter((w) => w.id !== worker.id)
      .map((w) => normalize(w.workerId)),
  )
  const register = workerRegister(
    surname,
    givenName,
    id,
    taken,
    '',
    !worker.surname,
  )
  const existing = findTeam(roster.teams, department, team)
  const updated = {
    ...worker,
    department,
    surname,
    givenName,
    workerId: register,
    registerNo,
    phone,
    jobTitle,
    team: existing?.name ?? team,
  }
  const next = {
    ...roster,
    teams: existing
      ? roster.teams
      : [...roster.teams, { department, name: team }],
    workers: roster.workers.map((w) => (w.id === worker.id ? updated : w)),
  }
  return { updated, next }
}
export function parseTeam(
  data: SheetData,
  existing: string[],
  registers: string[],
  existingTeams: Unit[] = [],
  registerNos: string[] = [],
): Roster {
  const names = new Map(existing.map((name) => [name.toUpperCase(), name]))
  const ids = new Set(registers.map(normalize))
  const numbers = new Set(registerNos.filter(Boolean))
  const result: Roster = { departments: [], teams: [], workers: [] }
  const columns = data[0]?.map((v) => normalize(String(v ?? ''))) ?? []
  const positions = headers.map((h) => columns.indexOf(normalize(h)))
  if (positions[1] < 0) positions[1] = columns.indexOf('PARENTNAME')
  if (positions[4] < 0)
    positions[4] = columns.findIndex((c) =>
      ['PHONE', 'PHONENUMBER', 'WORKPHONENUMBER'].includes(c),
    )
  for (let i = 0; i < 3; i++)
    if (positions[i] < 0)
      throw Error('Add a column named “' + headers[i] + '”.')
  data.slice(1).forEach((row, index) => {
    if (row.every((v) => !String(v ?? '').trim())) return
    const at = 'Row ' + (index + 2) + ' · '
    const [dept, surname, givenName, id, phone, teamName, jobTitle, number] =
      positions.map((i) => String(row[i] ?? '').trim())
    const registerNo = number.toUpperCase()
    if (!dept) throw Error(at + 'Enter a department.')
    const deptKey = dept.toUpperCase()
    if (!names.has(deptKey)) {
      result.departments.push(dept)
      names.set(deptKey, dept)
    }
    const department = names.get(deptKey)!
    const hasWorker = !!(surname || givenName || id || phone)
    if (!hasWorker && !teamName) return
    const name = teamName || defaultTeam
    const team =
      findTeam(existingTeams, department, name) ??
      findTeam(result.teams, department, name)
    if (!team) result.teams.push({ department, name })
    if (!hasWorker) return
    const register = workerRegister(surname, givenName, id, ids, at)
    if (phoneProblem(phone)) throw Error(at + phoneProblem(phone))
    if (registerNoProblem(registerNo))
      throw Error(at + registerNoProblem(registerNo))
    if (registerNo && numbers.has(registerNo))
      throw Error(at + 'Another worker uses Register No ' + registerNo + '.')
    ids.add(normalize(register))
    if (registerNo) numbers.add(registerNo)
    result.workers.push({
      department,
      // randomUUID needs HTTPS. This temporary key also works on the HTTP site.
      id: 'new_' + crypto.getRandomValues(new Uint8Array(16)).join('_'),
      team: team?.name ?? name,
      surname,
      givenName,
      workerId: register,
      registerNo,
      phone,
      jobTitle,
    })
  })
  if (
    result.departments.some(
      (name) => !result.teams.some((t) => t.department === name),
    )
  )
    throw Error('Add a team for each new department.')
  if (
    !result.departments.length &&
    !result.teams.length &&
    !result.workers.length
  )
    throw Error('No new departments, teams or workers found.')
  return result
}

/** Takes a person off the team; once saved they are archived, not deleted. */
export function removeWorker(roster: Roster, id: string): Roster {
  return { ...roster, workers: roster.workers.filter((w) => w.id !== id) }
}

export function removeEmpty(
  roster: Roster,
  department: string,
  team?: string,
): Roster {
  if (
    roster.workers.some(
      (w) => w.department === department && (!team || w.team === team),
    )
  )
    throw Error('Move all workers first.')
  if (team)
    return {
      ...roster,
      teams: roster.teams.filter(
        (t) => t.department !== department || t.name !== team,
      ),
    }
  if (roster.teams.some((t) => t.department === department))
    throw Error('Remove all teams first.')
  return {
    ...roster,
    departments: roster.departments.filter((d) => d !== department),
  }
}

/** The rosters a person can follow: days on site, then days at rest. */
export const rosterKinds: Record<string, { site: number; rest: number }> = {
  '14/14': { site: 14, rest: 14 },
  '5/4': { site: 35, rest: 28 },
}

/**
 * Adds the roster fields to an updateWorker() result. No roster clears the
 * cycle start; a roster needs one.
 */
export function withRoster(
  { updated, next }: { updated: Worker; next: Roster },
  roster: string,
  cycleStart: string,
) {
  if (roster && !rosterKinds[roster]) throw Error('Choose 14/14 or 5/4.')
  if (roster && !cycleStart)
    throw Error('Choose the cycle start: the first site day of the rotation.')
  const worker = { ...updated, roster, cycleStart: roster ? cycleStart : '' }
  return {
    updated: worker,
    next: {
      ...next,
      workers: next.workers.map((w) => (w.id === worker.id ? worker : w)),
    },
  }
}
