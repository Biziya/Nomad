import { openStore } from '../src/shared/storage.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHistory } from '../src/shared/history.ts'

test('mixed operations undo and redo in order', () => {
  const history = createHistory()
  const state = { schedule: 0, team: 0, codes: 0 }
  for (const key of Object.keys(state))
    history.commit(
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
  for (let i = 0; i < 3; i++) history.travel(false, 'Manager')
  assert.deepEqual(state, { schedule: 0, team: 0, codes: 0 })
  for (let i = 0; i < 3; i++) history.travel(true, 'Manager')
  assert.deepEqual(state, { schedule: 1, team: 1, codes: 1 })
})
test('only the last 100 entries can be undone', () => {
  const h = createHistory()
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
  const h = createHistory()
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
  const h = createHistory()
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

test('stale undo and redo cannot overwrite another tab', () => {
  const data = new Map()
  const db = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  }
  const key = 'nomad.schedule.2026'
  for (const forward of [true, false]) {
    const first = openStore(db),
      h = createHistory()
    const save = (next) => {
      try {
        first.save(key, next)
        return true
      } catch {
        return false
      }
    }
    h.commit(
      'edit',
      first.initial[key],
      { 'a-1': 'AL' },
      save,
      false,
      'Manager',
    )
    if (forward) h.travel(false, 'Manager')
    openStore(db).save(key, { 'b-0': forward ? 'R' : 'S' })
    assert.equal(h.travel(forward, 'Manager'), undefined)
    assert.equal((forward ? h.redo : h.undo).label, 'edit')
    assert.deepEqual(openStore(db).initial[key], { 'b-0': forward ? 'R' : 'S' })
  }
})

test('refresh clears both stacks, including edits hidden by the current role', () => {
  const history = createHistory()
  assert.equal(history.hasEntries, false)
  history.commit('move', 0, 1, () => true, true, 'Manager')
  history.commit('edit', 1, 2, () => true, false, 'Manager')
  history.travel(false, 'Manager')
  assert.equal(history.hasEntries, true)
  history.clear()
  assert.equal(history.hasEntries, false)
  assert.equal(history.travel(false, 'Manager'), undefined)
  assert.equal(history.travel(true, 'Manager'), undefined)
})
