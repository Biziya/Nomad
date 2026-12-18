import test from 'node:test'
import assert from 'node:assert/strict'
import { createUndoStack } from '../src/shared/undoStack.ts'

test('mixed operations undo and redo in order', () => {
  const undoStack = createUndoStack()
  const state = { schedule: 0, team: 0, codes: 0 }
  for (const key of Object.keys(state))
    undoStack.commit(
      key,
      0,
      1,
      (v) => {
        state[key] = v
        return true
      },
      key === 'team',
      'Manager',
    )
  for (let i = 0; i < 3; i++) undoStack.travel(false, 'Manager')
  assert.deepEqual(state, { schedule: 0, team: 0, codes: 0 })
  for (let i = 0; i < 3; i++) undoStack.travel(true, 'Manager')
  assert.deepEqual(state, { schedule: 1, team: 1, codes: 1 })
})
test('only the last 100 entries can be undone', () => {
  const h = createUndoStack()
  let value = 0
  for (let i = 0; i < 110; i++)
    h.commit(
      'edit',
      i,
      i + 1,
      (v) => {
        value = v
        return true
      },
      false,
      'Manager',
    )
  for (let i = 0; i < 110; i++) h.travel(false, 'Manager')
  assert.equal(value, 10)
})
test('failed save or undo preserves both stacks and successful edits clear redo', () => {
  const h = createUndoStack()
  let ok = true
  h.commit('A', 0, 1, () => ok, false, 'Manager')
  ok = false
  assert.equal(h.travel(false, 'Manager'), undefined)
  assert.equal(h.undo.label, 'A')
  ok = true
  h.travel(false, 'Manager')
  assert.equal(
    h.commit('B', 0, 2, () => false, false, 'Manager'),
    false,
  )
  assert.equal(h.redo.label, 'A')
  h.commit('C', 0, 3, () => true, false, 'Manager')
  assert.equal(h.redo, undefined)
})
test('role changes gate commits, undo and redo', () => {
  const h = createUndoStack()
  h.commit('team', 0, 1, () => true, true, 'Manager')
  assert.equal(h.travel(false, 'Developer'), undefined)
  assert.equal(h.travel(false, 'Guest'), undefined)
  assert.equal(h.travel(false, 'Manager').label, 'team')
  assert.equal(h.travel(true, 'Guest'), undefined)
  assert.equal(
    h.commit('edit', 0, 1, () => true, false, 'Guest'),
    false,
  )
  assert.equal(
    h.commit('team', 0, 1, () => true, true, 'Developer'),
    false,
  )
})

test('refresh clears both stacks, including edits hidden by the current role', () => {
  const undoStack = createUndoStack()
  assert.equal(undoStack.hasEntries, false)
  undoStack.commit('move', 0, 1, () => true, true, 'Manager')
  undoStack.commit('edit', 1, 2, () => true, false, 'Manager')
  undoStack.travel(false, 'Manager')
  assert.equal(undoStack.hasEntries, true)
  undoStack.clear()
  assert.equal(undoStack.hasEntries, false)
  assert.equal(undoStack.travel(false, 'Manager'), undefined)
  assert.equal(undoStack.travel(true, 'Manager'), undefined)
})
