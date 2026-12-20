import { validateSchedule } from '../src/schedule/rules.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  affectedRows,
  bounds,
  includes,
  shiftRange,
  applyRange,
  blockFromRange,
  pasteBlock,
  readBlock,
  writeBlock,
} from '../src/schedule/range.ts'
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

test('narrow validation matches a full-year scan for assignments and transfers', () => {
  const people = ['a', 'b', 'c'].map((id) => ({
    id,
    name: id,
    days: Array(365).fill(''),
  }))
  const start = { start: p(0, 0), end: p(0, 0) }
  const dest = shiftRange(start, 2, 0, 3, 31)
  const before = { 'a-29': 'R+T', 'c-32': 'S+T', 'b-2': 'UB' }
  for (const action of [
    'AL',
    'S',
    '',
    { dx: 0, dy: 2, copy: true },
    { dx: 0, dy: 2, copy: false },
  ]) {
    const next = applyRange(people, 29, before, start, action)
    const affected = affectedRows(
      people,
      start,
      ...(typeof action === 'string' ? [] : [dest]),
    )
    assert.deepEqual(
      validateSchedule(affected, before, next, 2026),
      validateSchedule(people, before, next, 2026),
    )
  }
})
test('moving UB onto a different worker’s weekend rejects the whole draft', () => {
  const people = ['a', 'b'].map((id) => ({
    id,
    name: id,
    days: Array(365).fill(''),
  }))
  const start = { start: p(0, 0), end: p(0, 0) }
  const dest = shiftRange(start, 1, 2, 2, 31)
  const before = { 'a-0': 'UB' }
  const next = applyRange(people, 0, before, start, {
    dx: 2,
    dy: 1,
    copy: false,
  })
  assert.throws(
    () =>
      validateSchedule(affectedRows(people, start, dest), before, next, 2026),
    /weekend/,
  )
  assert.deepEqual(before, { 'a-0': 'UB' })
})

const codes = new Set(['S', 'R', 'AL'])

test('copy reads reverse selections and unsaved clears at the month offset', () => {
  assert.deepEqual(blockFromRange(rows, 1, { 'a-1': 'R', 'a-2': '' }, source), [
    ['R', ''],
  ])
})

test('copy uses Windows Excel row terminators and preserves trailing blanks', () => {
  const block = [
    ['S', 'AL', ''],
    ['R', '', 'S'],
  ]
  assert.equal(writeBlock(block), 'S\tAL\t\r\nR\t\tS\r\n')
  assert.deepEqual(readBlock(writeBlock(block)), block)
  assert.equal(writeBlock([['S']]), 'S\r\n')
  assert.deepEqual(readBlock(writeBlock([['S'], ['']])), [['S'], ['']])
})

test('Excel line endings and empty cells survive paste', () => {
  assert.deepEqual(readBlock('S\t\r\n\tR\r\n'), [
    ['S', ''],
    ['', 'R'],
  ])
  assert.deepEqual(readBlock('\n\n'), [[''], ['']])
  assert.deepEqual(readBlock(''), [['']])
})

test('paste repeats over the selection, clears blanks and keeps unrelated changes', () => {
  const area = { start: p(1, 2), end: p(0, 0) }
  const before = { 'a-0': 'S', 'a-2': 'AL' }
  const result = pasteBlock(rows, 1, 3, before, area, [['R', '']], codes)
  assert.deepEqual(result.next, {
    'a-0': 'S',
    'a-1': 'R',
    'a-2': '',
    'a-3': 'R',
    'b-1': 'R',
    'b-2': '',
    'b-3': 'R',
  })
  assert.equal(result.count, 6)
  assert.equal(before['a-2'], 'AL')
})

test('paste grows from one cell and clips both edges', () => {
  const at = { start: p(1, 2), end: p(1, 2) }
  const result = pasteBlock(
    rows,
    0,
    4,
    {},
    at,
    [
      ['AL', 'S', 'R'],
      ['S', 'S', ''],
    ],
    codes,
  )
  assert.deepEqual(result.next, { 'b-2': 'AL', 'b-3': 'S' })
  assert.equal(result.count, 2)
  assert.deepEqual(result.range.end, p(1, 3))
})

test('unknown codes anywhere reject the entire paste before clipping', () => {
  const before = { 'a-0': 'S' }
  assert.throws(
    () => pasteBlock(rows, 0, 2, before, source, [['R', 'BAD', 'NO']], codes),
    /BAD, NO/,
  )
  assert.deepEqual(before, { 'a-0': 'S' })
  assert.throws(
    () => pasteBlock(rows, 0, 2, before, source, [['S'], ['R', 'S']], codes),
    /rectangular/,
  )
})
