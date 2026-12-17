import test from 'node:test'
import assert from 'node:assert/strict'
import { importRoster, importSchedule } from '../src/app/importExcel.ts'

const altan = {
  id: '11',
  department: 'GEOLOGY',
  team: 'General',
  surname: 'A.',
  givenName: 'Altan',
  register: 'DE1',
  phone: '99112233',
}
const roster = {
  departments: ['GEOLOGY'],
  teams: [{ department: 'GEOLOGY', name: 'General' }],
  workers: [altan],
}
const row = (values) => ({
  row: 2,
  department: 'GEOLOGY',
  team: 'General',
  surname: 'A.',
  givenName: 'Altan',
  registerNo: 'DE1',
  workPhone: '99112233',
  ...values,
})

test('a roster file updates known people and adds new ones', () => {
  const result = importRoster(roster, [
    row({ team: 'drilling', workPhone: '88' }), // Altan moves and gets a new phone
    row({ registerNo: 'DE2', surname: 'B.', department: 'geology' }), // new person
    row({ registerNo: 'DE3', department: 'NEW', team: 'Rig' }), // new department and team
  ])
  assert.deepEqual([result.added, result.updated, result.unchanged], [2, 1, 0])
  assert.deepEqual(result.next.departments, ['GEOLOGY', 'NEW'])
  assert.deepEqual(result.next.teams.slice(1), [
    { department: 'GEOLOGY', name: 'drilling' },
    { department: 'NEW', name: 'Rig' },
  ])
  assert.deepEqual(result.next.workers[0], {
    ...altan,
    team: 'drilling',
    phone: '88',
  })
  assert.equal(result.next.workers[1].department, 'GEOLOGY') // matched ignoring case
  assert.ok(!/^\d+$/.test(result.next.workers[1].id)) // new people get a new id
})

test('a roster column updates the roster; a row without one keeps it', () => {
  const onRoster = {
    ...roster,
    workers: [{ ...altan, roster: '14/14', cycleStart: '2027-01-02' }],
  }
  const kept = importRoster(onRoster, [row({})])
  assert.deepEqual([kept.updated, kept.next.workers[0].roster], [0, '14/14'])
  const changed = importRoster(onRoster, [
    row({ roster: '5/4', cycleStart: '2027-01-16' }),
  ])
  assert.equal(changed.updated, 1)
  assert.deepEqual(
    [changed.next.workers[0].roster, changed.next.workers[0].cycleStart],
    ['5/4', '2027-01-16'],
  )
})

test('an identical roster row changes nothing', () => {
  const result = importRoster(roster, [row({})])
  assert.deepEqual([result.added, result.updated, result.unchanged], [0, 0, 1])
  assert.deepEqual(result.next.workers, [altan])
})

test('a schedule file overwrites, clears, and skips days that already match', () => {
  const base = (id) =>
    id === '11'
      ? Object.assign(Array(365).fill(''), { 0: 'UB', 1: 'S' })
      : undefined
  const pending = { '11-2': 'R' }
  const result = importSchedule([altan], base, pending, [
    { registerNo: 'DE1', day: 0, code: 'UB' }, // same as saved: no change
    { registerNo: 'DE1', day: 1, code: '' }, // clears S
    { registerNo: 'DE1', day: 2, code: 'R' }, // same as unsaved: no change
    { registerNo: 'DE1', day: 3, code: 'S' }, // fills an empty day
    { registerNo: 'DE9', day: 3, code: 'S' }, // not on screen: ignored
  ])
  assert.deepEqual(result.next, { '11-1': '', '11-2': 'R', '11-3': 'S' })
  assert.deepEqual([result.changed, result.people], [2, 1])
  assert.deepEqual(result.ids, ['11']) // who the preview shows
  assert.deepEqual(pending, { '11-2': 'R' }) // the old cells are not touched
})
