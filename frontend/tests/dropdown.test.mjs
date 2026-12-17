import test from 'node:test'
import assert from 'node:assert/strict'
import { dropdownKey } from '../src/components/dropdownKeys.ts'

const texts = ['GEOLOGY', 'GEOPHYSIC', 'HYDROGEOLOGY', 'DATA MANAGEMENT']
const closed = { open: false, active: 1 }
const open = { open: true, active: 1 }

test('arrows, Enter and Space open a closed dropdown', () => {
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter', ' '])
    assert.deepEqual(dropdownKey(key, closed, texts), { open: true, active: 1 })
  assert.equal(dropdownKey('Tab', closed, texts), null)
})

test('an open dropdown moves, stops at the ends and chooses', () => {
  assert.deepEqual(dropdownKey('ArrowDown', open, texts), {
    open: true,
    active: 2,
  })
  assert.deepEqual(dropdownKey('ArrowUp', { open: true, active: 0 }, texts), {
    open: true,
    active: 0,
  })
  assert.deepEqual(dropdownKey('End', open, texts), { open: true, active: 3 })
  assert.deepEqual(dropdownKey('Home', open, texts), { open: true, active: 0 })
  assert.deepEqual(dropdownKey('Enter', open, texts), {
    open: false,
    active: 1,
    choose: true,
  })
  assert.deepEqual(dropdownKey('Escape', open, texts), {
    open: false,
    active: 1,
  })
})

test('a letter jumps to the next match, wrapping', () => {
  // From GEOPHYSIC, G wraps round to GEOLOGY.
  assert.deepEqual(dropdownKey('g', open, texts), { open: true, active: 0 })
  assert.deepEqual(dropdownKey('d', open, texts), { open: true, active: 3 })
  // Closed, a letter chooses straight away, like a native select.
  assert.deepEqual(dropdownKey('h', closed, texts), {
    open: false,
    active: 2,
    choose: true,
  })
  assert.equal(dropdownKey('z', open, texts), null)
})

test('an empty list ignores keys', () => {
  assert.equal(dropdownKey('ArrowDown', { open: false, active: -1 }, []), null)
})
