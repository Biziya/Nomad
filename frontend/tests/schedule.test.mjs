import test from 'node:test'
import assert from 'node:assert/strict'
import { validateSchedule } from '../src/schedule/rules.ts'
import {
  parseTeam,
  headers,
  loadRoster,
  renameDepartment,
  renameTeam,
  removeEmpty,
  moveWorker,
} from '../src/team/team.ts'

const rows = [{ id: 'A', name: 'Test', days: Array(365).fill('') }]
const validate = (draft, previous = {}) =>
  validateSchedule(rows, previous, draft, 2026)

test('rejects a weekend UB in a bulk assignment', () => {
  assert.throws(() => validate({ 'A-1': 'UB', 'A-2': 'UB' }), /weekend/)
  assert.throws(() => validate({ 'A-3': 'UB' }), /weekend/)
  assert.equal(validate({ 'A-4': 'UB' })['A-4'], 'UB')
})

test('fills site days across January and February, preserving other shifts', () => {
  const draft = { 'A-29': 'R+T', 'A-32': 'S+T', 'A-33': 'AL' }
  const result = validate(draft)
  assert.deepEqual(result, { ...draft, 'A-30': 'S', 'A-31': 'S' })
  assert.throws(() => validate({ ...result, 'A-30': 'AL' }, result), /Only S/)
  assert.throws(() => validate({ ...result, 'A-31': 'R+T' }, result), /Only S/)
  assert.throws(() => validate({ ...draft, 'A-31': 'NS' }), /Only S/)
  assert.equal(validate({ ...result, 'A-30': '' }, result)['A-30'], 'S')
})

test('unrelated edits leave legacy conflicts intact', () => {
  const prior = { 'A-2': 'UB', 'A-4': 'R+T', 'A-5': 'AL', 'A-6': 'S+T' }
  const draft = { ...prior, 'A-10': 'S' }
  assert.deepEqual(validate(draft, prior), draft)
})

test('import reuses existing departments, preserves phone text and rejects duplicates', () => {
  const row = ['Geology', 'Test', 'One', 'A1', '001']
  const team = parseTeam(
    [headers, row, ['New', 'Test', 'Two', 'B2']],
    ['GEOLOGY'],
    [],
  )
  assert.deepEqual(team.departments, ['New'])
  assert.equal(team.workers[0].phone, '001')
  assert.equal(team.workers[1].phone, '')
  assert.throws(() => parseTeam([headers, row, row], [], []), /duplicate/)
  assert.throws(() => parseTeam([headers, row], [], ['a1']), /duplicate/)
  assert.throws(() => parseTeam([headers, ['A', 'B']], [], []), /surname/)
  const legacy = headers
    .slice(0, 5)
    .map((h) => (h === 'Surname' ? 'Parent name' : h))
  assert.equal(parseTeam([legacy, row], [], []).workers[0].surname, 'Test')
})

test('legacy workers keep their schedule keys after renames', () => {
  const data = loadRoster(
    {
      departments: ['Survey'],
      workers: [
        {
          department: 'Survey',
          surname: 'S',
          givenName: 'B',
          register: 'A',
          phone: '',
        },
      ],
    },
    { departments: [], workers: [] },
  )
  assert.equal(data.workers[0].team, 'General')
  const renamed = renameDepartment(data, 'Survey', 'Research')
  const result = renameTeam(renamed, renamed.teams[0], 'North')
  assert.equal(result.workers[0].id, 'A')
  assert.equal(result.workers[0].team, 'North')
  assert.equal(result.workers[0].department, 'Research')
  assert.throws(() => removeEmpty(result, 'Research', 'North'), /workers/)
  const empty = { ...result, workers: [] }
  assert.throws(() => removeEmpty(empty, 'Research'), /teams/)
  const noTeams = removeEmpty(empty, 'Research', 'North')
  assert.deepEqual(removeEmpty(noTeams, 'Research').departments, [])
})

test('Excel assigns teams per department and reuses matching names', () => {
  const result = parseTeam(
    [
      headers,
      ['A', 'Ab', 'C', '1', '', 'East'],
      ['A', 'D', 'E', '2', '', 'east'],
      ['B', 'F', 'G', '3', '', 'East'],
    ],
    [],
    [],
  )
  assert.equal(result.teams.length, 2)
  assert.equal(result.workers[1].team, 'East')
  assert.throws(() => renameDepartment(result, 'A', 'b'), /unique/)
})

test('new departments need a team and transfers preserve worker identity', () => {
  assert.throws(() => parseTeam([headers, ['Empty']], [], []), /team/)
  const base = parseTeam(
    [
      headers,
      ['A', 'Test', 'One', '01', '', 'North'],
      ['B', '', '', '', '', 'North'],
    ],
    [],
    [],
  )
  const moved = moveWorker(base, base.workers[0].id, base.teams[1])
  assert.deepEqual(moved.workers[0], { ...base.workers[0], department: 'B' })
  assert.equal(base.workers[0].department, 'A')
  assert.throws(() => removeEmpty(moved, 'B', 'North'), /workers/)
  assert.throws(
    () =>
      moveWorker(base, base.workers[0].id, {
        department: 'B',
        name: 'Missing',
      }),
    /exists/,
  )
})
