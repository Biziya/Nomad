import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseTeam,
  headers,
  updateWorker,
  displayName,
  moveWorker,
  mergeRoster,
  removeEmpty,
} from '../src/team/team.ts'
const roster = parseTeam(
  [
    headers,
    ['A', 'Test', 'One', 'AB01', '', 'North'],
    ['B', 'Test', 'Two', 'XY02', '', 'West'],
  ],
  [],
  [],
)
const worker = roster.workers[0]
test('editing into a new team stages the whole change without mutating the roster', () => {
  const { updated, next } = updateWorker(roster, worker, [
    'B',
    'Test',
    'One',
    'CHANGED',
    '',
    'North',
  ])
  assert.deepEqual(next.teams, [
    ...roster.teams,
    { department: 'B', name: 'North' },
  ])
  assert.deepEqual(next.workers, [updated, roster.workers[1]])
  assert.equal(updated.id, worker.id)
  assert.equal(updated.department, 'B')
  assert.equal(worker.department, 'A')
  assert.equal(roster.teams.length, 2)
})

test('editing a register and moving twice preserves schedule identity', () => {
  const { updated, next } = updateWorker(roster, worker, [
    'B',
    'New',
    'Name',
    'changed',
    '',
    'west',
  ])
  assert.equal(updated.id, worker.id)
  assert.equal(updated.register, 'CHANGED')
  assert.equal(updated.team, 'West')
  assert.equal(displayName(updated), 'New Name')
  assert.deepEqual(next.teams, roster.teams)
  const moved = moveWorker(next, updated.id, roster.teams[0])
  assert.equal(moved.workers[0].id, worker.id)
  assert.equal(worker.register, 'AB01')
})
test('edit rejects normalized duplicate registers and accepts own register', () => {
  assert.throws(() =>
    updateWorker(roster, worker, ['A', 'X', 'Y', 'xy-02', '', 'North']),
  )
  assert.equal(
    updateWorker(roster, worker, ['A', 'X.', 'Y', 'ab01', '', 'North']).updated
      .phone,
    '',
  )
})
test('worker and Excel require surname, given name, register', () => {
  for (const i of [1, 2, 3]) {
    const row = ['A', 'X', 'Y', 'ABC', '', 'West']
    row[i] = ''
    assert.throws(() => updateWorker(roster, worker, row))
    assert.throws(() => parseTeam([headers, row], [], []))
  }
})
test('empty department cannot be created or occupied department removed', () => {
  assert.throws(() =>
    mergeRoster(roster, { departments: ['C'], teams: [], workers: [] }),
  )
  assert.throws(() => removeEmpty(roster, 'A'))
})
test('import trims fields, formats initials first and preserves phone zeros', () => {
  const w = parseTeam(
    [headers, ['  Dept', ' S.', ' Example', ' AB', ' 001']],
    [],
    [],
  ).workers[0]
  assert.equal(displayName(w), 'S.Example')
  assert.equal(w.phone, '001')
  assert.equal(w.department, 'Dept')
})
