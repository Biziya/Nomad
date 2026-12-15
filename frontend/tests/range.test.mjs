import test from 'node:test'
import assert from 'node:assert/strict'
import {
  affectedRows,
  bounds,
  includes,
  shiftRange,
  applyRange,
} from '../src/range.ts'
const p = (row, col) => ({ row, col })
const source = { start: p(0, 1), end: p(0, 0) }
const rows = [
  { id: 'a', days: ['', 'S', 'AL', ''] },
  { id: 'b', days: ['', '', '', ''] },
]
test('reverse selections include both endpoints', () => {
  assert.deepEqual(bounds(source), { top: 0, bottom: 0, left: 0, right: 1 })
  assert.ok(includes(source, p(0, 1)))
  assert.ok(!includes(source, p(1, 1)))
})
test('reject all four out-of-bounds drops', () => {
  for (const [dy, dx] of [
    [-1, 0],
    [0, -1],
    [2, 0],
    [0, 2],
  ])
    assert.equal(shiftRange(source, dy, dx, 2, 3), null)
})
test('overlapping move reads original values with a month offset', () => {
  const before = { 'a-1': 'R' }
  const result = applyRange(rows, 1, before, source, {
    dy: 0,
    dx: 1,
    copy: false,
  })
  assert.deepEqual(result, { 'a-1': '', 'a-2': 'R', 'a-3': 'AL' })
  assert.deepEqual(before, { 'a-1': 'R' })
})
test('overlapping copy preserves the source outside the destination', () => {
  assert.deepEqual(
    applyRange(rows, 1, {}, source, { dy: 0, dx: 1, copy: true }),
    { 'a-2': 'S', 'a-3': 'AL' },
  )
})
test('vertical transfer and bulk clear use visible worker IDs', () => {
  assert.deepEqual(
    applyRange(rows, 1, {}, source, { dy: 1, dx: 0, copy: false }),
    { 'a-1': '', 'a-2': '', 'b-1': 'S', 'b-2': 'AL' },
  )
  assert.deepEqual(applyRange(rows, 1, {}, source, ''), {
    'a-1': '',
    'a-2': '',
  })
})

test('validation includes both moved ranges in display order exactly once', () => {
  const workers = ['a', 'b', 'c']
  const dest = shiftRange(source, 2, 0, 3, 3)
  assert.deepEqual(affectedRows(workers, dest, source, source), ['a', 'c'])
})
