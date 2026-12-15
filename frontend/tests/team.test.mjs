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
} from '../src/team.ts'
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
test('editing a register and moving twice preserves schedule identity', () => {
  const updated = updateWorker(roster, worker, [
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
  const moved = moveWorker(
    { ...roster, workers: [updated] },
    updated.id,
    roster.teams[0],
  )
  assert.equal(moved.workers[0].id, worker.id)
  assert.equal(worker.register, 'AB01')
})
test('edit rejects normalized duplicate registers and accepts own register', () => {
  assert.throws(() =>
    updateWorker(roster, worker, ['A', 'X', 'Y', 'xy-02', '', 'North']),
  )
  assert.equal(
    updateWorker(roster, worker, ['A', 'X.', 'Y', 'ab01', '', 'North']).phone,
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
