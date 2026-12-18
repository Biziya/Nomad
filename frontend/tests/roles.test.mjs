import test from 'node:test'
import assert from 'node:assert/strict'
import { previewRoles, shownRole } from '../src/app/roles.ts'

test('a preview can only lower the real role', () => {
  assert.deepEqual(previewRoles('Manager'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Developer'), ['Guest', 'Developer'])
  assert.deepEqual(previewRoles('Guest'), ['Guest'])
  assert.equal(shownRole('Developer', 'Manager'), 'Developer')
  assert.equal(shownRole('Manager', 'Guest'), 'Guest')
})

test('an unknown or missing role acts as Guest', () => {
  assert.equal(shownRole(undefined, null), 'Guest')
  assert.equal(shownRole('', 'Manager'), 'Guest')
  assert.equal(shownRole('Admin', null), 'Guest')
  assert.equal(shownRole('Manager', null), 'Manager')
})
