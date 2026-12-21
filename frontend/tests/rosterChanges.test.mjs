import { renameDepartment, renameTeam } from '../src/team/rename.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  renameOf,
  rosterChanges,
  rosterCount,
  touchedPeople,
  touchedGroups,
  unitKey,
} from '../src/app/rosterChanges.ts'
import { toChangeSet } from '../src/app/pending.ts'
import {
  moveWorker,
  moveWorkerTo,
  moveTeam,
  moveDepartment,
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
  workerId: 'DE1',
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
  workerId: 'DE1',
  workPhone: '99112233',
  roster: null,
  cycleStart: null,
  jobTitle: null,
  registerNo: null,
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
    workerId: 'DE9',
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
        workerId: 'DE9',
        workPhone: null,
        roster: null,
        cycleStart: null,
        jobTitle: null,
        registerNo: null,
      },
    },
  ])

  const pending = {
    cells: { 'f00d-1-4': 'S', '11-0': 'R' },
    codes: [],
    removedCodes: [],
    editedCodes: {},
    roster: next,
    renames: [],
  }
  const set = toChangeSet(pending, () => undefined, 2026, team)
  assert.deepEqual(set.cells, [
    { employeeId: 0, newKey: 'f00d-1', day: 4, before: '', after: 'S' },
    { employeeId: 11, day: 0, before: '', after: 'R' },
  ])
})

test('editing a phone is one edit', () => {
  const next = {
    ...base,
    workers: [{ ...altan, phone: '' }],
  }
  const set = rosterChanges(base, next, [])
  assert.equal(set.employeeEdits.length, 1)
  assert.equal(set.employeeEdits[0].after.workPhone, null)
})

test('a new job title is one edit', () => {
  const next = { ...base, workers: [{ ...altan, jobTitle: 'Driller' }] }
  const set = rosterChanges(base, next, [])
  assert.equal(set.employeeEdits.length, 1)
  assert.equal(set.employeeEdits[0].before.jobTitle, null)
  assert.equal(set.employeeEdits[0].after.jobTitle, 'Driller')
})

test('removing a person and an empty team and department', () => {
  const bold = { ...altan, id: '12', team: 'Drilling', workerId: 'DE2' }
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
      before: { ...altanValues, team: 'Drilling', workerId: 'DE2' },
    },
  ])
  assert.deepEqual(set.removedTeams, [
    { department: 'GEOLOGY', name: 'Drilling' },
    { department: 'OLD', name: 'X' },
  ])
  assert.deepEqual(set.removedDepartments, ['OLD'])
  assert.equal(rosterCount(set), 4)
})

test('a removed person coming back is a restore, not a new person', () => {
  const back = { ...altan, id: '40', team: 'Drilling', workerId: 'DE40' }
  const set = rosterChanges(base, { ...base, workers: [altan, back] }, [])
  assert.deepEqual(set.restoredEmployees, [
    { id: 40, department: 'GEOLOGY', team: 'Drilling' },
  ])
  assert.deepEqual(set.newEmployees, [])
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

test('a new roster is an edit', () => {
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
  assert.equal(set.employeeEdits[0].after.roster, '5/4')
  assert.equal(set.employeeEdits[0].after.cycleStart, '2027-01-16')
})

test('order is local to each group and reversible without changing the original', () => {
  const start = {
    departments: ['GEOLOGY', 'Field'],
    teams: [...base.teams, { department: 'Field', name: 'General' }],
    workers: [
      altan,
      { ...altan, id: '12' },
      { ...altan, id: '13', department: 'Field' },
    ],
  }
  assert.equal(moveTeam(start, start.teams[2], 1), start)
  assert.equal(moveDepartment(start, 'Field', 2), start)
  const first = moveWorkerTo(start, '12', start.teams[0], 0)
  const back = moveWorkerTo(first, '12', start.teams[0], 1)
  assert.equal(rosterCount(rosterChanges(start, back, [])), 0)
  const ordered = moveTeam(moveDepartment(first, 'Field', 0), start.teams[1], 0)
  const changes = rosterChanges(start, ordered, [])
  assert.equal(rosterCount(changes), 3)
  assert.deepEqual(changes.order.after.departments, ['Field', 'GEOLOGY'])
  assert.deepEqual(
    changes.order.after.teams.map((t) => t.name),
    ['General', 'Drilling', 'General'],
  )
  assert.deepEqual(changes.order.after.teams[2].people, ['12', '11'])
  assert.deepEqual([...touchedPeople(changes)], ['12'])
  const moved = moveWorkerTo(ordered, '12', start.teams[2], 0)
  const transfer = rosterChanges(start, moved, [])
  assert.deepEqual(transfer.order.after.teams[0].people, ['12', '13'])
  assert.equal(transfer.employeeEdits[0].after.department, 'Field')
  assert.equal(start.workers[1].department, 'GEOLOGY')
  assert.equal(
    moveWorkerTo(start, '11', { department: 'Field', name: 'Missing' }, 0),
    start,
  )
  assert.equal(
    moveWorkerTo(
      start,
      '11',
      { department: 'Field', name: 'general' },
      0,
    ).workers.find((w) => w.id === '11').team,
    'General',
  )
})

test('moving a team keeps its members in order and stays in department', () => {
  const start = {
    ...base,
    departments: [...base.departments, 'Other'],
    teams: [...base.teams, { department: 'Other', name: 'General' }],
    workers: [
      altan,
      { ...altan, id: '12' },
      { ...altan, id: '13', team: 'Drilling' },
    ],
  }
  const next = moveTeam(start, { ...start.teams[0] }, 1)
  assert.deepEqual(next.teams, [start.teams[1], start.teams[0], start.teams[2]])
  assert.deepEqual(
    rosterChanges(start, next, []).order.after.teams.map((t) => t.people),
    [['13'], ['11', '12'], []],
  )
  assert.equal(moveTeam(next, start.teams[0], 2), next)
  const changes = rosterChanges(start, next, [])
  assert.equal(rosterCount(changes), 1)
  assert.deepEqual(
    [...touchedGroups(changes).teams],
    [unitKey('GEOLOGY', 'General')],
  )
  assert.equal(touchedPeople(changes).size, 0)
  assert.equal(
    rosterCount(rosterChanges(start, moveTeam(next, start.teams[0], 0), [])),
    0,
  )
})

test('only the moved worker is marked, including adjacent swaps and transfers', () => {
  const start = {
    ...base,
    workers: [altan, { ...altan, id: '12' }, { ...altan, id: '13' }],
  }
  for (const [team, index] of [
    [0, 1],
    [0, 2],
    [1, 0],
  ]) {
    const next = moveWorkerTo(start, '11', start.teams[team], index)
    const set = rosterChanges(start, next, [])
    assert.equal(rosterCount(set), 1)
    assert.deepEqual([...touchedPeople(set)], ['11'])
    assert.equal(set.employeeEdits.length, team)
    const back = rosterChanges(
      start,
      moveWorkerTo(next, '11', start.teams[0], 0),
      [],
    )
    assert.equal(rosterCount(back), 0)
    assert.equal(touchedPeople(back).size, 0)
  }
})

test('inserting a department below another saves its first empty team in order', () => {
  const start = { ...base, departments: ['GEOLOGY', 'Last'] }
  const batch = {
    departments: ['New'],
    teams: [{ department: 'New', name: 'East' }],
    workers: [],
  }
  const next = mergeRoster(start, batch, 'GEOLOGY')
  const set = rosterChanges(start, next, [])
  assert.deepEqual(set.order.after.departments, ['GEOLOGY', 'New', 'Last'])
  assert.deepEqual(set.order.after.teams.at(-1).people, [])
  assert.deepEqual([...touchedGroups(set).departments], ['New'])
  assert.throws(() => mergeRoster(start, { ...batch, teams: [] }, 'GEOLOGY'))
})

test('an empty team accepts its first transfer and marks one worker', () => {
  const next = moveWorkerTo(base, '11', base.teams[1], 0)
  const set = rosterChanges(base, next, [])
  assert.deepEqual(
    set.order.after.teams.map((t) => t.people),
    [[], ['11']],
  )
  assert.equal(rosterCount(set), 1)
  assert.deepEqual([...touchedPeople(set)], ['11'])
})

test('an adjacent swap marks the last mover after earlier moves were reversed', () => {
  const start = { ...base, workers: [altan, { ...altan, id: '12' }] }
  const unit = base.teams[0]
  const swapped = moveWorkerTo(start, '11', unit, 1)
  const reset = moveWorkerTo(swapped, '12', unit, 1)
  assert.equal(rosterCount(rosterChanges(start, reset, [])), 0)
  const again = moveWorkerTo(reset, '11', unit, 1)
  const changes = rosterChanges(start, again, [])
  assert.equal(rosterCount(changes), 1)
  assert.deepEqual([...touchedPeople(changes)], ['11'])
})
