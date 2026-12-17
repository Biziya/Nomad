import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changedCells,
  codeUses,
  conflictSummary,
  dayLabel,
  pendingCount,
  reviewLines,
  saveLabel,
  saveQuestion,
  toChangeSet,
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
  codes: [{ code: 'YY', mn: 'Шинэ', en: 'New', color: '#abcdef' }],
}

test('only cells that differ from the database count as changes', () => {
  assert.deepEqual(changedCells(pending.cells, base), [
    { id: '11', day: 0, before: 'UB', after: 'R' },
    { id: '12', day: 1, before: '', after: 'S' },
  ])
  assert.equal(pendingCount(pending, base, 0), 3)
  assert.equal(
    pendingCount(
      { cells: { '11-0': 'UB' }, codes: [], removedCodes: [] },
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
    cells: [
      { employeeId: 11, day: 0, before: 'UB', after: 'R' },
      { employeeId: 12, day: 1, before: '', after: 'S' },
    ],
    codes: [{ code: 'YY', nameMn: 'Шинэ', nameEn: 'New', color: '#abcdef' }],
  })
})

test('review lists new codes first, then cells by name and date', () => {
  const set = toChangeSet(
    { ...pending, cells: { ...pending.cells, '11-1': '' } },
    base,
    2026,
    noTeam,
  )
  assert.deepEqual(reviewLines(set, name), [
    { label: 'New code YY', after: 'New · Шинэ · #abcdef' },
    { label: 'A. Altan · 1 Jan', before: 'UB', after: 'R' },
    { label: 'B. Bold · 2 Jan', before: 'Empty', after: 'S' },
  ])
})

test('clearing a cell reads as a change to Empty', () => {
  const set = toChangeSet(
    { cells: { '11-61': '' }, codes: [], removedCodes: [] },
    base,
    2026,
    noTeam,
  )
  assert.deepEqual(reviewLines(set, name), [
    { label: 'A. Altan · 3 Mar', before: 'S', after: 'Empty' },
  ])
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

test('the Save button says how many changes wait', () => {
  assert.equal(saveLabel(0), 'Save to database, nothing to save')
  assert.equal(saveLabel(1), 'Save to database, 1 unsaved change')
  assert.equal(saveLabel(12), 'Save to database, 12 unsaved changes')
})

test('the review asks before saving', () => {
  assert.match(
    saveQuestion(1),
    /^You are about to save 1 change to the database\./,
  )
  assert.match(saveQuestion(3), /save 3 changes to the database/)
})
