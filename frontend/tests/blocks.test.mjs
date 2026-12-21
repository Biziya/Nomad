import test from 'node:test'
import assert from 'node:assert/strict'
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
