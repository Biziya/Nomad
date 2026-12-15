import test from 'node:test'
import assert from 'node:assert/strict'
import { validateSchedule } from '../src/schedule/rules.ts'
const rows = ['a', 'b'].map((id) => ({
  id,
  name: id,
  days: Array(365).fill(''),
}))
test('two cross-month pairs fill independently including the end of the year', () => {
  const result = validateSchedule(
    rows,
    {},
    { 'a-57': 'R+T', 'a-60': 'S+T', 'a-332': 'R+T', 'a-364': 'S+T' },
    2026,
  )
  for (const i of [58, 59, 333, 363]) assert.equal(result['a-' + i], 'S')
})
test('legacy unmatched starts close at the last start, preserving the existing rule', () => {
  const before = { 'a-1': 'R+T', 'a-3': 'R+T' }
  assert.deepEqual(
    validateSchedule(rows, before, { ...before, 'a-5': 'S+T' }, 2026),
    { ...before, 'a-4': 'S', 'a-5': 'S+T' },
  )
})
test('invalid multi-worker assignment leaves both inputs untouched', () => {
  const draft = { 'a-0': 'R+T', 'a-2': 'S+T', 'b-2': 'UB' }
  const copy = { ...draft }
  assert.throws(() => validateSchedule(rows, {}, draft, 2026))
  assert.deepEqual(draft, copy)
})
test('removing a boundary allows other codes without clearing surrounding days', () => {
  const old = { 'a-0': 'R+T', 'a-1': 'S', 'a-2': 'S', 'a-3': 'S+T' }
  const draft = { ...old, 'a-1': 'AL', 'a-3': '' }
  assert.deepEqual(validateSchedule(rows, old, draft, 2026), draft)
})
