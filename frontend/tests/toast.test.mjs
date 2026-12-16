import test from 'node:test'
import assert from 'node:assert/strict'
import { enqueue } from '../src/shared/toasts.ts'

test('duplicate feedback replaces the old timer and stays unique', () => {
  const first = { id: 1, type: 'success', message: 'Saved' }
  const latest = { ...first, id: 2 }
  assert.deepEqual(enqueue([first], latest), [latest])
})

test('retain persistent errors when limiting routine messages to three', () => {
  const error = { id: 1, type: 'error', message: 'Not saved' }
  let items = [error]
  for (let id = 2; id <= 5; id++)
    items = enqueue(items, { id, type: 'success', message: String(id) })
  assert.deepEqual(
    items.map((item) => item.id),
    [1, 4, 5],
  )
})

test('an additional critical failure stays queued until a visible error is dismissed', () => {
  let queue = []
  for (let id = 1; id <= 4; id++)
    queue = enqueue(queue, { id, type: 'error', message: String(id) })
  assert.equal(queue.length, 4)
  assert.deepEqual(
    queue.slice(0, 3).map((item) => item.id),
    [1, 2, 3],
  )
  assert.deepEqual(
    queue.slice(1, 4).map((item) => item.id),
    [2, 3, 4],
  )
})
