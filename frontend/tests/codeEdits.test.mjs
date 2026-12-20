import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  codeProblem,
  savedKey,
  shownCodes,
  splitForDelete,
  usageOf,
  withEdit,
  withoutCodes,
} from '../src/settings/codeEdits.ts'

const entry = (code, mn = code + ' мн', en = code + ' en') => ({
  code,
  mn,
  en,
  color: '#bcf0cf',
})
const saved = [entry('UB'), entry('S'), entry('OTH'), entry('V')]
const none = { codes: [], removedCodes: [], editedCodes: {} }
const codesOf = (pending) => shownCodes(saved, pending).map((e) => e.code)

test('an edit shows in place and points back to the saved code', () => {
  const renamed = withEdit(none, saved, 'OTH', entry('OTX', 'Бусад'))
  assert.deepEqual(codesOf(renamed), ['UB', 'S', 'OTX', 'V'])
  assert.equal(savedKey('OTX', saved, renamed), 'OTH')
  // Editing it again still edits OTH; editing it back drops the edit.
  const again = withEdit(renamed, saved, 'OTX', entry('OTY'))
  assert.deepEqual(Object.keys(again.editedCodes), ['OTH'])
  assert.deepEqual(withEdit(again, saved, 'OTY', entry('OTH')).editedCodes, {})
})

test('a code added since the last save is changed where it is', () => {
  const added = { ...none, codes: [entry('NEW')] }
  const edited = withEdit(added, saved, 'NEW', entry('NEX'))
  assert.deepEqual(edited.codes.map((c) => c.code), ['NEX'])
  assert.deepEqual(edited.editedCodes, {})
})

test('deleting removes saved codes by their saved name and drops new ones', () => {
  const pending = withEdit(
    { ...none, codes: [entry('NEW')] },
    saved,
    'OTH',
    entry('OTX'),
  )
  const left = withoutCodes(pending, saved, ['OTX', 'NEW', 'V'])
  assert.deepEqual(left.removedCodes, ['OTH', 'V'])
  assert.deepEqual(left.editedCodes, {})
  assert.deepEqual(left.codes, [])
  // No. is the row's place, so it follows what is left.
  assert.deepEqual(codesOf(left), ['UB', 'S'])
})

test('a code is in use by saved days, days on screen or rosters', () => {
  const uses = { UB: 120, OTH: 0 }
  assert.deepEqual(usageOf('UB', 'UB', uses, 3), { roster: false, days: 120 })
  assert.deepEqual(usageOf('OTX', 'OTH', uses, 2), { roster: false, days: 2 })
  assert.deepEqual(usageOf('S', 'S', uses, 0), { roster: true, days: 0 })
  assert.deepEqual(usageOf('NEW', null, uses, 0), { roster: false, days: 0 })
})

test('the form blocks a blank, bad, taken or in-use code', () => {
  const taken = ['UB', 'S', 'OTH']
  const free = { roster: false, days: 0 }
  assert.equal(codeProblem('', taken), 'Enter a code.')
  assert.equal(codeProblem('TOOLONG', taken), 'Use up to 5 letters, numbers or +.')
  assert.equal(codeProblem('UB', taken), 'This code already exists.')
  assert.equal(codeProblem('S+T', taken), null)
  assert.equal(codeProblem('V', taken, 'V', { roster: false, days: 9 }), null)
  assert.equal(codeProblem('VV', taken, 'V', free), null)
  assert.match(
    codeProblem('UBX', taken, 'UB', { roster: false, days: 120 }),
    /^UB is used on 120 schedule days, so its code can't be renamed/,
  )
  assert.match(
    codeProblem('SS', taken, 'S', { roster: true, days: 0 }),
    /^S is used by rosters/,
  )
})

test('delete keeps the codes in use and names why', () => {
  const use = (code) => ({ roster: code === 'S', days: code === 'UB' ? 120 : 0 })
  assert.deepEqual(splitForDelete(['UB', 'OTH', 'S', 'V'], use), {
    deletable: ['OTH', 'V'],
    kept: ['UB is used on 120 schedule days', 'S is used by rosters'],
  })
})
