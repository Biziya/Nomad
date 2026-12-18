import test from 'node:test'
import assert from 'node:assert/strict'
import { applyStep, reverseRenames, stepOf } from '../src/app/steps.ts'

const none = {
  cells: {},
  codes: [],
  removedCodes: [],
  roster: null,
  renames: [],
}
const days = new Map([['11', ['UB', '', 'S']]])
const base = (id) => days.get(id)
const entry = { code: 'YY', mn: 'Шинэ', en: 'New', color: '#abcdef' }
const roster = (workers) => ({ departments: ['G'], teams: [], workers })
const altan = {
  id: '11',
  department: 'G',
  team: 'General',
  surname: 'A.',
  givenName: 'Altan',
  register: 'DE1',
  phone: '',
}

test('a cell step undoes to the old value and redoes to the new one, after saving', () => {
  const step = stepOf(
    none,
    { ...none, cells: { '11-0': 'R' } },
    base,
    roster([]),
    [],
  )
  assert.deepEqual(step.cells, [{ key: '11-0', before: 'UB', after: 'R' }])
  // Saved: nothing is pending any more, and undo becomes a new change back.
  assert.deepEqual(applyStep(none, step, 'undo', new Map()).cells, {
    '11-0': 'UB',
  })
  assert.deepEqual(applyStep(none, step, 'redo', new Map()).cells, {
    '11-0': 'R',
  })
})

test('undoing an added code deletes it; undoing a deleted code adds it back', () => {
  const added = stepOf(none, { ...none, codes: [entry] }, base, roster([]), [])
  assert.deepEqual(applyStep(none, added, 'undo', new Map()).removedCodes, [
    'YY',
  ])
  const deleted = stepOf(
    none,
    { ...none, removedCodes: ['YY'] },
    base,
    roster([]),
    [entry],
  )
  assert.deepEqual(applyStep(none, deleted, 'undo', new Map()).codes, [entry])
  // Undo while the deletion is still pending just drops it.
  const pending = { ...none, removedCodes: ['YY'] }
  assert.deepEqual(
    applyStep(pending, deleted, 'undo', new Map()).removedCodes,
    [],
  )
})

test('a team step undoes to the team before it, with new people under their saved ids', () => {
  const dorj = {
    ...altan,
    id: 'new-1',
    surname: 'D.',
    givenName: 'Dorj',
    register: 'DE9',
  }
  const saved = roster([altan])
  const step = stepOf(
    none,
    { ...none, roster: roster([altan, dorj]) },
    base,
    saved,
    [],
  )
  assert.deepEqual(applyStep(none, step, 'undo', new Map()).roster, saved)
  const redo = applyStep(none, step, 'redo', new Map([['new-1', '40']]))
  assert.deepEqual(
    redo.roster.workers.map((w) => w.id),
    ['11', '40'],
  )
})

test('renames are undone newest first, each back to its old name', () => {
  const renames = [
    { kind: 'department', department: '', from: 'G', to: 'GEO' },
    { kind: 'team', department: 'GEO', from: 'General', to: 'Rig' },
  ]
  assert.deepEqual(reverseRenames(renames), [
    { kind: 'team', department: 'GEO', from: 'Rig', to: 'General' },
    { kind: 'department', department: '', from: 'GEO', to: 'G' },
  ])
})
