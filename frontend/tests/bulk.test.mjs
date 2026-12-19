import test from 'node:test'
import assert from 'node:assert/strict'
import {
  moveWorkers,
  removeWorkers,
  restoreToOldTeams,
  restoredWorker,
  nameList,
} from '../src/team/bulk.ts'
import {
  headers,
  parseTeam,
  registerNoProblem,
  updateWorker,
  fullName,
} from '../src/team/team.ts'

const worker = (id, department, team, extra = {}) => ({
  id,
  department,
  team,
  surname: 'S' + id,
  givenName: 'G' + id,
  workerId: 'W' + id,
  phone: '',
  ...extra,
})
const roster = {
  departments: ['GEOS', 'MINE'],
  teams: [
    { department: 'GEOS', name: 'GEOLOGY' },
    { department: 'GEOS', name: 'DRILL' },
    { department: 'MINE', name: 'PIT' },
  ],
  workers: [
    worker('1', 'GEOS', 'GEOLOGY'),
    worker('2', 'GEOS', 'GEOLOGY'),
    worker('3', 'GEOS', 'DRILL'),
  ],
}
const removed = (id, department, team, teamActive = true) => ({
  id,
  surname: 'R' + id,
  givenName: 'Person',
  workerId: 'AMNS' + id,
  registerNo: 'УБ900101' + id,
  workPhone: '99112233',
  jobTitle: 'Driller',
  department,
  team,
  teamActive,
  removedAt: '2026-12-01T00:00:00Z',
})

test('ticked workers move to another department and team at once', () => {
  const next = moveWorkers(roster, ['1', '3'], { department: 'MINE', name: 'pit' })
  assert.deepEqual(
    next.workers.map((w) => [w.id, w.department, w.team]),
    [
      ['1', 'MINE', 'PIT'],
      ['2', 'GEOS', 'GEOLOGY'],
      ['3', 'MINE', 'PIT'],
    ],
  )
})

test('moving refuses a missing team, nobody, or people already there', () => {
  assert.throws(
    () => moveWorkers(roster, ['1'], { department: 'GEOS', name: 'GONE' }),
    /no longer exists/,
  )
  assert.throws(
    () => moveWorkers(roster, [], { department: 'MINE', name: 'PIT' }),
    /Choose the people/,
  )
  assert.throws(
    () => moveWorkers(roster, ['1', '2'], { department: 'GEOS', name: 'GEOLOGY' }),
    /already/,
  )
})

test('ticked workers are removed together', () => {
  assert.deepEqual(
    removeWorkers(roster, ['1', '3']).workers.map((w) => w.id),
    ['2'],
  )
  assert.throws(() => removeWorkers(roster, ['9']), /Choose the people/)
})

test('restore to old team keeps people whose team is gone for a team you pick', () => {
  const { back, homeless } = restoreToOldTeams(roster, [
    removed(40, 'GEOS', 'DRILL'),
    removed(41, 'GEOS', 'OLD', false),
    removed(42, 'GONE', 'X'),
  ])
  assert.deepEqual(
    back.map((w) => [w.id, w.department, w.team, w.workerId, w.registerNo, w.jobTitle]),
    [['40', 'GEOS', 'DRILL', 'AMNS40', 'УБ90010140', 'Driller']],
  )
  assert.deepEqual(homeless.map((p) => p.id), [41, 42])
  assert.equal(
    restoredWorker(removed(41, 'GEOS', 'OLD'), { department: 'MINE', name: 'PIT' }).team,
    'PIT',
  )
})

test('review names stop after six', () => {
  const people = Array.from({ length: 8 }, (_, i) => ({ surname: 'A' + i, givenName: 'B' }))
  assert.equal(nameList(people), 'A0 B, A1 B, A2 B, A3 B, A4 B, A5 B and 2 more')
  assert.equal(fullName({ surname: 'BATBAATAR', givenName: 'Munkh-Erdene' }), 'BATBAATAR Munkh-Erdene')
})

test('Register No is empty or 10 capitals and digits, Latin or Mongolian', () => {
  for (const ok of ['', 'УБ90010112', 'уб90010112', 'AB12345678', 'ӨҮ12345678'])
    assert.equal(registerNoProblem(ok), '', ok)
  for (const bad of ['УБ9001011', 'УБ900101123', 'УБ 9001011'])
    assert.match(registerNoProblem(bad), /10 letters and digits/, bad)
})

test('editing saves Register No in capitals and refuses a number someone else has', () => {
  const numbered = {
    ...roster,
    workers: roster.workers.map((w) =>
      w.id === '2' ? { ...w, registerNo: 'УБ90010112' } : w,
    ),
  }
  const one = numbered.workers[0]
  const values = (number) => ['GEOS', 'S1', 'G1', 'W1', '', 'GEOLOGY', '', number]
  assert.equal(updateWorker(numbered, one, values('аа12345678')).updated.registerNo, 'АА12345678')
  assert.throws(() => updateWorker(numbered, one, values('уб90010112')), /Another worker uses this Register No/)
  assert.throws(() => updateWorker(numbered, one, values('12')), /10 letters and digits/)
})

test('adding workers checks Register No and the Worker ID header', () => {
  assert.equal(headers[3], 'Worker ID')
  assert.equal(headers[7], 'Register No')
  const add = (number, taken = []) =>
    parseTeam(
      [headers, ['GEOS', 'NEW', 'Person', 'AMNS900', '', 'GEOLOGY', '', number]],
      ['GEOS'],
      ['W1'],
      roster.teams,
      taken,
    )
  assert.equal(add('уб90010199').workers[0].registerNo, 'УБ90010199')
  assert.equal(add('').workers[0].workerId, 'AMNS900')
  assert.throws(() => add('УБ90010199', ['УБ90010199']), /Another worker uses Register No/)
  assert.throws(() => add('123'), /10 letters and digits/)
})
