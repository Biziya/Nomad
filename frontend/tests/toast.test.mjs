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
    items = enqueue(items, { id, type: 'info', message: String(id) })
  assert.deepEqual(
    items.map((item) => item.id),
    [1, 4, 5],
  )
})
