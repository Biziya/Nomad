import test from 'node:test'
import assert from 'node:assert/strict'
import {
  editCount,
  editedValue,
  resetEdit,
  setEdit,
} from '../src/import/edits.ts'

test('a cell edit is kept by row and field, days by column letter', () => {
  let edits = setEdit({}, 17, 'employeeCode', 'AMNS147')
  edits = setEdit(edits, 17, { day: 'G' }, 'UB')
  edits = setEdit(edits, 15, 'name', 'Nurbolat SERIK')
  assert.deepEqual(edits, {
    15: { name: 'Nurbolat SERIK' },
    17: { employeeCode: 'AMNS147', days: { G: 'UB' } },
  })
  assert.equal(editedValue(edits, 17, { day: 'G' }), 'UB')
  assert.equal(editedValue(edits, 17, { day: 'H' }), undefined)
  assert.equal(editedValue(edits, 16, 'name'), undefined)
  assert.equal(editCount(edits), 3)
})

test('an emptied cell is an edit, not a reset', () => {
  const edits = setEdit({}, 20, { day: 'K' }, '')
  assert.equal(editedValue(edits, 20, { day: 'K' }), '')
  assert.equal(editCount(edits), 1)
})

test('reset to file value drops the field, and the row once it is empty', () => {
  let edits = setEdit(setEdit({}, 17, 'employeeCode', 'X'), 17, { day: 'G' }, 'UB')
  edits = resetEdit(edits, 17, { day: 'G' })
  assert.deepEqual(edits, { 17: { employeeCode: 'X' } })
  edits = resetEdit(edits, 17, 'employeeCode')
  assert.deepEqual(edits, {})
  assert.deepEqual(resetEdit({}, 3, 'name'), {})
})
