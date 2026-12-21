import test from 'node:test'
import assert from 'node:assert/strict'
import {
  restoreNames,
  groupWorkers,
  filterGroups,
} from '../src/schedule/groups.ts'
import { scheduleBlocks } from '../src/schedule/blocks.ts'

test('empty teams have an add target without a fake employee or shift row', () => {
  const teams = ['One', 'Two'].map((name) => ({ department: 'A', name }))
  const employees = [0, 1].map((row) => ({ unit: teams[1], team: 'Two', row }))
  const groups = [{ name: 'A', employees, index: 0 }]
  const [block] = scheduleBlocks(groups, { departments: ['A'], teams })
  assert.deepEqual(
    block.rows.map((r) => [r.span, r.employee?.row]),
    [
      [1, undefined],
      [2, 0],
      [0, 1],
    ],
  )
  assert.equal(scheduleBlocks(groups)[0].rows.length, 2)
})

test('legacy initial-first and full name filters survive reload', () => {
  const people = [
    { surname: 'Bat', givenName: 'One' },
    { surname: 'Bold', givenName: 'One' },
    { surname: 'Smith', givenName: 'Two' },
  ]
  const filters = { name: ['B.One', 'Smith Two'], team: ['North'] }
  assert.deepEqual(restoreNames(filters, people), {
    name: ['One.B', 'Two.S'],
    team: ['North'],
  })
  const exact = { name: ['One.B'] }
  assert.equal(restoreNames(exact, people), exact)
})

test('the schedule finds a worker by full or abbreviated name and filters by displayed name', () => {
  const worker = {
    id: '1',
    department: 'Ops',
    team: 'West',
    surname: 'Sarangerel',
    givenName: 'Biziya',
  }
  const roster = {
    departments: ['Ops'],
    teams: [{ department: 'Ops', name: 'West' }],
    workers: [worker],
  }
  for (const query of ['Sarangerel Biziya', 'biziya.s']) {
    const groups = groupWorkers(roster, roster.departments, query, () => [])
    const [row] = filterGroups(groups, { name: ['Biziya.S'] })[0].employees
    assert.equal(row.short, 'Biziya.S')
    assert.equal(row.name, 'Sarangerel Biziya')
  }
})
