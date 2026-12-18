import test from 'node:test'
import assert from 'node:assert/strict'
import { historyText, shortAccount, shortDay } from '../src/app/historyLines.ts'

const entry = {
  at: '2026-12-18T09:00:00Z',
  by: 'CORP\\boss',
  what: 'cell',
  employeeId: 1,
  person: 'A.Altan',
  day: '2026-03-03',
  before: 'UB',
  after: '',
  summary: '',
}

test('a cell line names the person, day and both codes', () => {
  assert.equal(historyText(entry), 'A.Altan · 3 Mar: UB → Empty')
  assert.equal(shortDay('2028-02-29'), '29 Feb')
})

test('other lines use the summary, and accounts drop their domain', () => {
  assert.equal(
    historyText({ ...entry, what: 'person', day: null, summary: 'Added X' }),
    'Added X',
  )
  assert.equal(shortAccount('CORP\\boss'), 'boss')
  assert.equal(shortAccount('boss'), 'boss')
})
