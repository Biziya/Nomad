import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  workerInput,
  autofillOff,
  newSeed,
  pickFields,
} from '../src/shared/formFields.ts'

test('each form gets new field names the browser has never seen', () => {
  const seeds = new Set(Array.from({ length: 50 }, newSeed))
  assert.equal(seeds.size, 50)
  const a = autofillOff('Work phone', 'abc123', 4)
  const b = autofillOff('Work phone', 'xyz789', 4)
  assert.notEqual(a.name, b.name)
  assert.equal(a.name, a.id)
  assert.equal(a.autoComplete, 'off')
  const given = workerInput('Given name', 'abc123', 2)
  assert.equal(given['aria-label'], 'Worker field 2')
  assert.equal(given['aria-describedby'], given.id + '-hint')
  assert.equal(given['data-field'], 'Given name')
  assert.doesNotMatch(a.name, /phone|name|tel/i)
  assert.equal(a['data-field'], 'Work phone')
})

test('fields start read-only and unlock on focus', () => {
  const props = autofillOff('Surname', 'abc123', 1)
  assert.equal(props.readOnly, true)
  const input = { readOnly: true }
  props.onFocus({ currentTarget: input })
  assert.equal(input.readOnly, false)
})

test('the form reads back by meaning, whatever the random names', () => {
  const data = new FormData()
  data.set('Department', 'GEOS')
  data.set('nmd-abc123-1', ' Bat ')
  data.set('nmd-abc123-4', '99112233')
  const get = pickFields(data, {
    Surname: 'nmd-abc123-1',
    'Work phone': 'nmd-abc123-4',
  })
  assert.equal(get('Department'), 'GEOS')
  assert.equal(get('Surname'), 'Bat')
  assert.equal(get('Work phone'), '99112233')
  assert.equal(get('Job title'), '')
})
