import test from 'node:test'
import assert from 'node:assert/strict'
import { previewRoles, rolePreviewOn, shownRole } from '../src/app/roles.ts'
import { scheduleMode } from '../src/schedule/mode.ts'

test('one manager button cycles Edit, Arrange, read-only table and back', () => {
  const edit = scheduleMode('Manager', false, 'edit')
  assert.ok(edit.canEdit && edit.canMove && edit.canEditPeople)
  const arrange = scheduleMode('Manager', false, edit.next)
  assert.equal(arrange.mode, 'arrange')
  assert.ok(arrange.canMove && arrange.canEditPeople && !arrange.canEdit)
  const view = scheduleMode('Manager', false, arrange.next)
  assert.equal(view.mode, 'view')
  assert.ok(!view.canEdit && !view.canMove && !view.canEditPeople)
  assert.deepEqual(scheduleMode('Manager', false, view.next), edit)
})

test('filters skip arranging and non-managers cannot enter manager modes', () => {
  const filtered = scheduleMode('Manager', true, 'arrange')
  assert.equal(filtered.mode, 'edit')
  assert.equal(filtered.next, 'view')
  assert.equal(scheduleMode('Manager', true, 'view').next, 'edit')
  assert.ok(!filtered.canMove)
  for (const role of ['Developer', 'Guest', 'Unknown']) {
    for (const mode of ['edit', 'arrange', 'view']) {
      const result = scheduleMode(role, false, mode)
      assert.equal(result.mode, undefined)
      assert.equal(result.canEdit, role === 'Developer')
      assert.ok(!result.canMove && !result.canEditPeople)
    }
  }
})

test('a developer or manager may preview other roles', () => {
  assert.deepEqual(previewRoles('Developer'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Manager'), ['Guest', 'Developer', 'Manager'])
  assert.deepEqual(previewRoles('Guest'), ['Guest'])
  assert.equal(shownRole('Developer', 'Manager'), 'Manager')
  assert.equal(shownRole('Developer', null), 'Developer')
  assert.equal(shownRole('Manager', 'Guest'), 'Guest')
  assert.equal(shownRole('Manager', 'Developer'), 'Developer')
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
