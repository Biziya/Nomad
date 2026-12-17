import test from 'node:test'
import assert from 'node:assert/strict'
import {
  renameOf,
  rosterChanges,
  rosterCount,
  rosterLines,
} from '../src/app/rosterChanges.ts'
import { toChangeSet } from '../src/app/pending.ts'
import {
  moveWorker,
  renameDepartment,
  renameTeam,
  mergeRoster,
  removeEmpty,
  removeWorker,
} from '../src/team/team.ts'

const altan = {
  id: '11',
  department: 'GEOLOGY',
  team: 'General',
  surname: 'A.',
  givenName: 'Altan',
  register: 'DE1',
  phone: '99112233',
}
const base = {
  departments: ['GEOLOGY'],
  teams: [
    { department: 'GEOLOGY', name: 'General' },
    { department: 'GEOLOGY', name: 'Drilling' },
  ],
  workers: [altan],
}
const altanValues = {
  department: 'GEOLOGY',
  team: 'General',
  surname: 'A.',
  givenName: 'Altan',
  registerNo: 'DE1',
  workPhone: '99112233',
  roster: null,
  cycleStart: null,
}

test('no unsaved team means no team changes', () => {
  assert.equal(rosterCount(rosterChanges(base, null, [])), 0)
  assert.equal(rosterCount(rosterChanges(base, base, [])), 0)
})

test('a move is an edit with before and after', () => {
  const set = rosterChanges(
    base,
    moveWorker(base, '11', { department: 'GEOLOGY', name: 'Drilling' }),
    [],
  )
  assert.deepEqual(set.employeeEdits, [
    {
      id: 11,
      before: altanValues,
      after: { ...altanValues, team: 'Drilling' },
    },
  ])
  assert.deepEqual(rosterLines(set), [
    {
      label: 'A.Altan · team',
      before: 'GEOLOGY / General',
      after: 'GEOLOGY / Drilling',
    },
  ])
})

test('renames are found by position and are not moves', () => {
  const step1 = renameDepartment(base, 'GEOLOGY', 'GEO')
  const r1 = renameOf(base, step1, { kind: 'department', name: 'GEOLOGY' })
  const unit = { department: 'GEO', name: 'Drilling' }
  const step2 = renameTeam(step1, unit, 'Rig')
  const r2 = renameOf(step1, step2, { kind: 'team', unit })
  assert.deepEqual(r2, {
    kind: 'team',
    department: 'GEO',
    from: 'Drilling',
    to: 'Rig',
  })

  const set = rosterChanges(base, step2, [r1, r2])
  assert.deepEqual(set.renames, [
    { kind: 'department', department: '', from: 'GEOLOGY', to: 'GEO' },
    { kind: 'team', department: 'GEO', from: 'Drilling', to: 'Rig' },
  ])
  assert.deepEqual(set.departments, [])
  assert.deepEqual(set.teams, [])
  assert.deepEqual(set.employeeEdits, []) // Altan's team only changed name
})

test('renaming twice saves one rename from the database name', () => {
  const a = renameDepartment(base, 'GEOLOGY', 'GEO')
  const b = renameDepartment(a, 'GEO', 'GEOS')
  const set = rosterChanges(base, b, [
    renameOf(base, a, { kind: 'department', name: 'GEOLOGY' }),
    renameOf(a, b, { kind: 'department', name: 'GEO' }),
  ])
  assert.deepEqual(set.renames, [
    { kind: 'department', department: '', from: 'GEOLOGY', to: 'GEOS' },
  ])
})

test('a new department, team and person, with cells for the new person', () => {
  const dorj = {
    id: 'f00d-1',
    department: 'DRILLING',
    team: 'Rig 1',
    surname: 'D.',
    givenName: 'Dorj',
    register: 'DE9',
    phone: '',
  }
  const next = mergeRoster(base, {
    departments: ['DRILLING'],
    teams: [{ department: 'DRILLING', name: 'Rig 1' }],
    workers: [dorj],
  })
  const team = rosterChanges(base, next, [])
  assert.deepEqual(team.departments, ['DRILLING'])
  assert.deepEqual(team.teams, [{ department: 'DRILLING', name: 'Rig 1' }])
  assert.deepEqual(team.newEmployees, [
    {
      key: 'f00d-1',
      values: {
        department: 'DRILLING',
        team: 'Rig 1',
        surname: 'D.',
        givenName: 'Dorj',
        registerNo: 'DE9',
        workPhone: null,
        roster: null,
        cycleStart: null,
      },
    },
  ])

  const pending = {
    cells: { 'f00d-1-4': 'S', '11-0': 'R' },
    codes: [],
    roster: next,
    renames: [],
  }
  const set = toChangeSet(pending, () => undefined, 2026, team)
  assert.deepEqual(set.cells, [
    { employeeId: 0, newKey: 'f00d-1', day: 4, before: '', after: 'S' },
    { employeeId: 11, day: 0, before: '', after: 'R' },
  ])
  assert.deepEqual(rosterLines(team), [
    { label: 'New department', after: 'DRILLING' },
    { label: 'New team', after: 'DRILLING / Rig 1' },
    { label: 'New person D.Dorj', after: 'DRILLING / Rig 1 · DE9' },
  ])
})

test('editing a phone lists only the phone', () => {
  const next = {
    ...base,
    workers: [{ ...altan, phone: '' }],
  }
  assert.deepEqual(rosterLines(rosterChanges(base, next, [])), [
    { label: 'A.Altan · phone', before: '99112233', after: 'Empty' },
  ])
})

test('removing a person and an empty team and department', () => {
  const bold = { ...altan, id: '12', team: 'Drilling', register: 'DE2' }
  const start = { ...base, workers: [altan, bold] }
  const next = removeEmpty(
    removeEmpty(
      {
        ...removeWorker(start, '12'),
        departments: [...base.departments, 'OLD'],
        teams: [...base.teams, { department: 'OLD', name: 'X' }],
      },
      'GEOLOGY',
      'Drilling',
    ),
    'OLD',
    'X',
  )
  const withOld = {
    ...start,
    departments: [...base.departments, 'OLD'],
    teams: [...base.teams, { department: 'OLD', name: 'X' }],
  }
  const set = rosterChanges(withOld, removeEmpty(next, 'OLD'), [])
  assert.deepEqual(set.removedEmployees, [
    {
      id: 12,
      before: { ...altanValues, team: 'Drilling', registerNo: 'DE2' },
    },
  ])
  assert.deepEqual(set.removedTeams, [
    { department: 'GEOLOGY', name: 'Drilling' },
    { department: 'OLD', name: 'X' },
  ])
  assert.deepEqual(set.removedDepartments, ['OLD'])
  assert.equal(rosterCount(set), 4)
  assert.deepEqual(rosterLines(set).at(0), {
    label: 'Remove person A.Altan',
    after: 'GEOLOGY / Drilling · DE2',
  })
})

test('a removed person coming back is a restore, not a new person', () => {
  const back = { ...altan, id: '40', team: 'Drilling', register: 'DE40' }
  const set = rosterChanges(base, { ...base, workers: [altan, back] }, [])
  assert.deepEqual(set.restoredEmployees, [
    { id: 40, department: 'GEOLOGY', team: 'Drilling' },
  ])
  assert.deepEqual(set.newEmployees, [])
  assert.deepEqual(
    rosterLines(set, () => 'Z.Zaya'),
    [{ label: 'Restore Z.Zaya', after: 'GEOLOGY / Drilling' }],
  )
})

test('a renamed team that is then removed is removed under its new name', () => {
  const renamed = renameTeam(
    base,
    { department: 'GEOLOGY', name: 'Drilling' },
    'Rig',
  )
  const rename = renameOf(base, renamed, {
    kind: 'team',
    unit: { department: 'GEOLOGY', name: 'Drilling' },
  })
  const set = rosterChanges(base, removeEmpty(renamed, 'GEOLOGY', 'Rig'), [
    rename,
  ])
  assert.deepEqual(set.removedTeams, [{ department: 'GEOLOGY', name: 'Rig' }])
})

test('a new roster is an edit with its own review lines', () => {
  const next = {
    ...base,
    workers: [{ ...altan, roster: '5/4', cycleStart: '2027-01-16' }],
  }
  const set = rosterChanges(base, next, [])
  assert.deepEqual(set.employeeEdits, [
    {
      id: 11,
      before: altanValues,
      after: { ...altanValues, roster: '5/4', cycleStart: '2027-01-16' },
    },
  ])
  assert.deepEqual(rosterLines(set), [
    { label: 'A.Altan · roster', before: 'Empty', after: '5/4' },
    { label: 'A.Altan · cycle start', before: 'Empty', after: '2027-01-16' },
  ])
})
