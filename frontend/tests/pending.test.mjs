import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changedCells,
  codeUses,
  conflictSummary,
  dayLabel,
  pendingCount,
  toChangeSet,
  withoutConflicts,
} from '../src/app/pending.ts'

// Worker 11 has UB on 1 Jan and S on 3 Mar (day 61); worker 12 has no entries.
const days = new Map([
  ['11', Object.assign(Array(365).fill(''), { 0: 'UB', 61: 'S' })],
])
const base = (id) => days.get(id)
const names = { 11: 'A. Altan', 12: 'B. Bold' }
const name = (id) => names[id] ?? 'Employee ' + id

const noTeam = {
  departments: [],
  teams: [],
  renames: [],
  newEmployees: [],
  employeeEdits: [],
  removedEmployees: [],
  restoredEmployees: [],
  removedTeams: [],
  removedDepartments: [],
}

const pending = {
  cells: {
    '11-0': 'R', // UB -> R
    '11-61': 'S', // edited back to what the database has: not a change
    '12-1': 'S', // empty -> S
    '11-2': '', // already empty: not a change
  },
  removedCodes: [],
  editedCodes: {
    V: { code: 'VV', mn: 'Чөлөө', en: 'Leave', color: '#bcf0cf' },
  },
  codes: [{ code: 'YY', mn: 'Шинэ', en: 'New', color: '#abcdef' }],
}

test('only cells that differ from the database count as changes', () => {
  assert.deepEqual(changedCells(pending.cells, base), [
    { id: '11', day: 0, before: 'UB', after: 'R' },
    { id: '12', day: 1, before: '', after: 'S' },
  ])
  assert.equal(pendingCount(pending, base, 0), 4)
  assert.equal(
    pendingCount(
      {
        cells: { '11-0': 'UB' },
        codes: [],
        removedCodes: [],
        editedCodes: {},
      },
      base,
      0,
    ),
    0,
  )
})

test('the save request carries before, after and new codes', () => {
  assert.deepEqual(toChangeSet(pending, base, 2026, noTeam), {
    year: 2026,
    roster: noTeam,
    removedCodes: [],
    editedCodes: [
      {
        code: 'V',
        newCode: 'VV',
        nameMn: 'Чөлөө',
        nameEn: 'Leave',
        color: '#bcf0cf',
      },
    ],
    cells: [
      { employeeId: 11, day: 0, before: 'UB', after: 'R' },
      { employeeId: 12, day: 1, before: '', after: 'S' },
    ],
    codes: [{ code: 'YY', nameMn: 'Шинэ', nameEn: 'New', color: '#abcdef' }],
  })
})

test('day labels follow the calendar, including leap years', () => {
  assert.equal(dayLabel(2026, 0), '1 Jan')
  assert.equal(dayLabel(2026, 364), '31 Dec')
  assert.equal(dayLabel(2028, 59), '29 Feb')
})

test('conflict summary names three cells and counts the rest', () => {
  const conflicts = [0, 1, 2, 3, 4].map((day) => ({ employeeId: 11, day }))
  assert.equal(
    conflictSummary(2026, conflicts, [], name),
    'A. Altan · 1 Jan, A. Altan · 2 Jan, A. Altan · 3 Jan and 2 more',
  )
  assert.equal(
    conflictSummary(2026, conflicts.slice(0, 1), [], name),
    'A. Altan · 1 Jan',
  )
})

test('code uses count saved days with unsaved edits on top', () => {
  const cells = { '11-0': 'R', '11-5': 'S', 'new-1-3': 'S' }
  assert.equal(codeUses('S', days, cells), 3) // 3 Mar, day 5 and the new person's cell
  assert.equal(codeUses('UB', days, cells), 0) // 1 Jan was changed to R
  assert.equal(codeUses('R', days, cells), 1)
})

test('a refused save drops only the clashing cells', () => {
  const edits = {
    cells: { '11-0': 'R', '11-1': 'S', 'new-1-0': 'S' },
    codes: [],
    removedCodes: [],
    roster: null,
    renames: [],
  }
  assert.deepEqual(withoutConflicts(edits, new Set(['11-0']), false).cells, {
    '11-1': 'S',
    'new-1-0': 'S',
  })
})

test('a clash over people also drops team edits and cells of new people', () => {
  const roster = { departments: [], workers: [] }
  const edits = {
    cells: { '11-0': 'R', 'new-1-0': 'S' },
    codes: [{ code: 'X' }],
    removedCodes: [],
    roster,
    renames: [{ kind: 'team' }],
  }
  const left = withoutConflicts(edits, new Set(), true)
  assert.deepEqual(left.cells, { '11-0': 'R' })
  assert.equal(left.roster, null)
  assert.deepEqual(left.renames, [])
  assert.deepEqual(left.codes, [{ code: 'X' }])
})
