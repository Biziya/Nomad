import test from 'node:test'
import assert from 'node:assert/strict'
import { previewRoles, rolePreviewOn, shownRole } from '../src/app/roles.ts'

test('only a developer may preview other roles', () => {
  assert.deepEqual(previewRoles('Developer'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Manager'), ['Manager'])
  assert.deepEqual(previewRoles('Guest'), ['Guest'])
  assert.equal(shownRole('Developer', 'Manager'), 'Manager')
  assert.equal(shownRole('Developer', null), 'Developer')
  assert.equal(shownRole('Manager', 'Guest'), 'Manager')
  assert.equal(shownRole('Developer', 'Guest'), 'Guest')
  assert.equal(shownRole('Guest', 'Manager'), 'Guest')
})

test('an unknown or missing role acts as Guest', () => {
  assert.equal(shownRole(undefined, null), 'Guest')
  assert.equal(shownRole('', 'Manager'), 'Guest')
  assert.equal(shownRole('Admin', null), 'Guest')
  assert.equal(shownRole('Manager', null), 'Manager')
})

test('the role switch is on in dev, or in a build with VITE_ROLE_PREVIEW=true', () => {
  assert.equal(rolePreviewOn({ DEV: true }), true)
  assert.equal(rolePreviewOn({ DEV: false, VITE_ROLE_PREVIEW: 'true' }), true)
  assert.equal(rolePreviewOn({ DEV: false, VITE_ROLE_PREVIEW: ' TRUE ' }), true)
  assert.equal(rolePreviewOn({ DEV: false }), false)
  assert.equal(rolePreviewOn({ DEV: false, VITE_ROLE_PREVIEW: 'false' }), false)
  assert.equal(rolePreviewOn({ DEV: false, VITE_ROLE_PREVIEW: '' }), false)
  assert.equal(rolePreviewOn(undefined), false)
})
