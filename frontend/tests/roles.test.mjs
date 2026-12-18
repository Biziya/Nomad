import test from 'node:test'
import assert from 'node:assert/strict'
import { previewRoles, shownRole } from '../src/app/roles.ts'

test('a developer may preview every role; others only lower ones', () => {
  assert.deepEqual(previewRoles('Developer'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Manager'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Guest'), ['Guest'])
  assert.equal(shownRole('Developer', 'Manager'), 'Manager')
  assert.equal(shownRole('Developer', null), 'Developer')
  assert.equal(shownRole('Manager', 'Guest'), 'Guest')
  assert.equal(shownRole('Guest', 'Manager'), 'Guest')
})

test('an unknown or missing role acts as Guest', () => {
  assert.equal(shownRole(undefined, null), 'Guest')
  assert.equal(shownRole('', 'Manager'), 'Guest')
  assert.equal(shownRole('Admin', null), 'Guest')
  assert.equal(shownRole('Manager', null), 'Manager')
})
