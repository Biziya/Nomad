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
  withRoster,
  shortName,
  phoneProblem,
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
  assert.equal(updated.workerId, 'CHANGED')
  assert.equal(updated.team, 'West')
  assert.equal(displayName(updated), 'New Name')
  assert.deepEqual(next.teams, roster.teams)
  const moved = moveWorker(next, updated.id, roster.teams[0])
  assert.equal(moved.workers[0].id, worker.id)
  assert.equal(worker.workerId, 'AB01')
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
test('worker and Excel require surname and given name', () => {
  for (const i of [1, 2]) {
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
    [headers, ['  Dept', ' S.', ' Example', ' AB', ' 00112233']],
    [],
    [],
  ).workers[0]
  assert.equal(displayName(w), 'S.Example')
  assert.equal(w.phone, '00112233')
  assert.equal(w.department, 'Dept')
})

test('a roster needs a cycle start, and no roster clears it', () => {
  const edit = { updated: worker, next: roster }
  const set = withRoster(edit, '5/4', '2027-01-16')
  assert.deepEqual(
    [set.updated.roster, set.updated.cycleStart],
    ['5/4', '2027-01-16'],
  )
  assert.equal(set.next.workers[0].roster, '5/4')
  assert.equal(roster.workers[0].roster, undefined) // the old roster is untouched
  const none = withRoster(
    { updated: set.updated, next: set.next },
    '',
    '2027-01-16',
  )
  assert.deepEqual([none.updated.roster, none.updated.cycleStart], ['', ''])
  assert.throws(() => withRoster(edit, '14/14', ''), /cycle start/)
  assert.throws(() => withRoster(edit, '7/7', '2027-01-16'), /14\/14 or 5\/4/)
})

test('the schedule shows the surname as an initial and the given name in full', () => {
  assert.equal(
    shortName({ surname: 'BATBAATAR', givenName: 'Munkh-Erdene' }),
    'B.Munkh-Erdene',
  )
  assert.equal(shortName({ surname: 'S.', givenName: 'Example' }), 'S.Example')
  assert.equal(
    shortName({ surname: '', givenName: 'Nurbolat.S' }),
    'Nurbolat.S',
  )
})

test('a phone is empty or 8 digits; an old phone left as it is stays', () => {
  assert.equal(phoneProblem(''), '')
  assert.equal(phoneProblem('99112233'), '')
  for (const bad of ['9911223', '991122334', '9911-223', '+9769911'])
    assert.match(phoneProblem(bad), /8 digits/)
  assert.throws(
    () => parseTeam([headers, ['A', 'Test', 'Three', 'ZZ03', '123']], [], []),
    /Row 2 · Enter the phone as 8 digits/,
  )
  const values = (phone) => [
    'A',
    'Test',
    'One',
    'AB01',
    phone,
    'North',
    'Driller',
  ]
  assert.throws(
    () => updateWorker(roster, worker, values('1234567')),
    /8 digits/,
  )
  const old = { ...worker, phone: '976-99112233' }
  const kept = { ...roster, workers: [old, ...roster.workers.slice(1)] }
  const { updated } = updateWorker(kept, old, values('976-99112233'))
  assert.equal(updated.jobTitle, 'Driller')
})

test('the job title is read from an import column when there is one', () => {
  const team = parseTeam(
    [headers, ['A', 'Test', 'Four', 'JT04', '', 'North', ' Geologist ']],
    ['A'],
    [],
  )
  assert.equal(team.workers[0].jobTitle, 'Geologist')
})

test('blank worker IDs can repeat, be cleared and stay blank on edits', () => {
  const batch = parseTeam(
    [headers, ['A', 'X', 'One'], ['A', 'X', 'Two', ' ']],
    [],
    [''],
  )
  assert.deepEqual(
    batch.workers.map((w) => w.workerId),
    ['', ''],
  )
  const row = ['A', 'X', 'One', '', '', 'North']
  assert.equal(updateWorker(roster, worker, row).updated.workerId, '')
  row[1] = ''
  assert.equal(
    updateWorker(roster, { ...worker, surname: '' }, row).updated.surname,
    '',
  )
})

test('new people get distinct non-database keys on HTTP without randomUUID', (t) => {
  t.mock.method(crypto, 'randomUUID', () => {
    throw Error('HTTPS only')
  })
  const row = ['A', 'Test', 'Worker']
  const { workers } = parseTeam([headers, row, row], [], [])
  assert.notEqual(workers[0].id, workers[1].id)
  assert.match(workers[0].id, /^new_/)
})
