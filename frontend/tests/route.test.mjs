import test from 'node:test'
import assert from 'node:assert/strict'
import { allowed, routeOf } from '../src/app/route.ts'

test('the address picks the page; anything else is the schedule', () => {
  assert.equal(routeOf('#people'), 'people')
  assert.equal(routeOf('#import'), 'import')
  assert.equal(routeOf('#settings'), 'settings')
  assert.equal(routeOf(''), 'schedule')
  assert.equal(routeOf('#nope'), 'schedule')
})

test('People and Import are for managers; Settings for all but guests', () => {
  const guest = { guest: true, manager: false }
  const developer = { guest: false, manager: false }
  const manager = { guest: false, manager: true }
  assert.equal(allowed('schedule', guest), true)
  assert.equal(allowed('settings', guest), false)
  assert.equal(allowed('settings', developer), true)
  assert.equal(allowed('people', developer), false)
  assert.equal(allowed('import', developer), false)
  assert.equal(allowed('people', manager), true)
  assert.equal(allowed('import', manager), true)
})
