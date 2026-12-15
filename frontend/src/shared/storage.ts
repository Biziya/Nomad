import type { Entry } from '../data'
import type { loadRoster } from '../team/team'

export type Records = {
  'nomad.team': Parameters<typeof loadRoster>[0]
  'nomad.codes': Entry[]
  'nomad.schedule.2026': Record<string, string>
}
type Key = keyof Records
type Database = Pick<Storage, 'getItem' | 'setItem'>
const keys: Key[] = ['nomad.team', 'nomad.codes', 'nomad.schedule.2026']

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function fields(value: unknown, names: string[]) {
  return object(value) && names.every((name) => typeof value[name] === 'string')
}
function validTeam(value: unknown): value is Records['nomad.team'] {
  if (
    !object(value) ||
    !Array.isArray(value.departments) ||
    !value.departments.every((d) => typeof d === 'string') ||
    !Array.isArray(value.workers)
  )
    return false
  const required = ['department', 'surname', 'givenName', 'register', 'phone']
  if (!value.workers.every((w) => fields(w, required))) return false
  // Legacy loading derives IDs from registers. Never do that to an edited worker.
  if (!('teams' in value))
    return value.workers.every((w) => !('id' in w) && !('team' in w))

  const departments = new Set(value.departments)
  const teams = value.teams
  if (
    !Array.isArray(teams) ||
    !teams.every(
      (t) => fields(t, ['name', 'department']) && departments.has(t.department),
    )
  )
    return false
  const ids = new Set<string>()
  for (const worker of value.workers) {
    if (!fields(worker, ['id', 'team']) || !worker.id || ids.has(worker.id))
      return false
    ids.add(worker.id)
    if (
      !teams.some(
        (t) => t.department === worker.department && t.name === worker.team,
      )
    )
      return false
  }
  return true
}
function validCodes(value: unknown): value is Entry[] {
  return (
    Array.isArray(value) &&
    value.every((item) => fields(item, ['code', 'en', 'mn', 'color']))
  )
}
function validSchedule(value: unknown): value is Record<string, string> {
  return (
    object(value) &&
    Object.entries(value).every(
      ([key, code]) =>
        /^.+-\d+$/.test(key) &&
        Number(key.slice(key.lastIndexOf('-') + 1)) < 365 &&
        typeof code === 'string',
    )
  )
}

export class InvalidData extends Error {
  constructor() {
    super('Invalid saved data')
  }
}
export type BrowserStore = {
  initial: Records
  refresh: () => BrowserStore | null
  save: <K extends Key>(key: K, next: Records[K]) => void
}

export function openStore(db: Database): BrowserStore {
  const snapshot = new Map(keys.map((key) => [key, db.getItem(key)]))
  const changed = () =>
    keys.some((key) => db.getItem(key) !== snapshot.get(key))
  function read<T>(key: Key, initial: T, valid: (v: unknown) => v is T): T {
    const raw = snapshot.get(key)
    if (raw == null) return initial
    let value: unknown
    try {
      value = JSON.parse(raw)
    } catch {
      throw new InvalidData()
    }
    if (!valid(value)) throw new InvalidData()
    return value
  }
  const initial: Records = {
    'nomad.team': read(
      'nomad.team',
      { departments: [], workers: [] },
      validTeam,
    ),
    'nomad.codes': read('nomad.codes', [], validCodes),
    'nomad.schedule.2026': read('nomad.schedule.2026', {}, validSchedule),
  }
  return {
    initial,
    // Only replace the workspace after all three records have been validated.
    refresh: () => (changed() ? openStore(db) : null),
    save<K extends Key>(key: K, next: Records[K]) {
      // A roster, its schedule and its codes must come from the same browser snapshot.
      const raw = JSON.stringify(next)
      if (changed()) throw new StaleData()
      db.setItem(key, raw)
      snapshot.set(key, raw)
    },
  }
}
class StaleData extends Error {}

export function loadBrowserStore() {
  try {
    return openStore(window.localStorage)
  } catch {
    return null
  }
}

export function persist<K extends Key>(
  store: BrowserStore,
  key: K,
  next: Records[K],
  report: (message: string) => void,
) {
  try {
    store.save(key, next)
    return true
  } catch (e) {
    report(
      e instanceof StaleData
        ? 'Another tab changed your data. Refresh before editing.'
        : e instanceof DOMException && e.name === 'QuotaExceededError'
          ? 'Browser storage is full. Changes were not saved.'
          : 'Couldn’t save your changes. Check your browser’s storage settings.',
    )
    return false
  }
}
