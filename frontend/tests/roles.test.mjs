import test from 'node:test'
import assert from 'node:assert/strict'
import { previewRoles, rolePreviewOn, shownRole } from '../src/app/roles.ts'
import { scheduleMode } from '../src/schedule/mode.ts'

test('manager switches between editing and arranging without overlapping controls', () => {
  const edit = scheduleMode('Manager', false, false)
  assert.ok(edit.canEdit && edit.canEditPeople && !edit.active)
  assert.equal(edit.toggleTitle, 'Switch to Arrange mode')
  const arrange = scheduleMode('Manager', false, !edit.active)
  assert.ok(
    arrange.active &&
      !arrange.canEdit &&
      arrange.canEditPeople &&
      arrange.canMove &&
      edit.canMove,
  )
  assert.equal(arrange.toggleTitle, 'Switch to Edit mode')
  assert.deepEqual(scheduleMode('Manager', false, !arrange.active), edit)
})

test('filters exit Arrange mode and role changes preserve edit permissions', () => {
  const filtered = scheduleMode('Manager', true, true)
  assert.ok(filtered.canEdit && !filtered.active && !filtered.canMove)
  assert.equal(filtered.toggleTitle, 'Clear search and filters to arrange')
  const developer = scheduleMode('Developer', false, true)
  assert.ok(developer.canEdit && !developer.canEditPeople && !developer.active)
  for (const role of ['Guest', 'Unknown']) {
    const view = scheduleMode(role, false, true)
    assert.ok(
      !view.canMove && !view.canEdit && !view.canEditPeople && !view.active,
    )
  }
})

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

test('only manager modes change the schedule header', () => {
  assert.equal(scheduleMode('Manager', false, false).mode, 'edit')
  assert.equal(scheduleMode('Manager', false, true).mode, 'arrange')
  assert.equal(scheduleMode('Manager', true, true).mode, 'edit')
  for (const role of ['Guest', 'Developer'])
    assert.equal(scheduleMode(role, false, true).mode, undefined)
})
