import test from 'node:test'
import assert from 'node:assert/strict'
import { scheduleExport } from '../src/schedule/export.ts'

test('export keeps visible order, month offsets, unsaved values and colors', () => {
  const row = {
    id: '3',
    department: 'Ops',
    team: 'West',
    name: 'Test One',
    short: 'One.T',
    days: ['', 'S', 'R'],
  }
  const result = scheduleExport(
    2026,
    1,
    [{ ...row, id: 'new', phone: '01111111' }, row],
    [{ index: 1 }, { index: 2 }],
    { 'new-1': 'X', '3-2': '' },
    [
      { code: 'X', color: '#123456' },
      { code: 'S', color: '#abcdef' },
    ],
    [{ code: 'S', color: '#abcdef' }],
  )
  assert.equal(result.month, 2)
  assert.equal(result.rows[0].name, 'One.T')
  assert.deepEqual(
    result.rows.map((r) => [r.id, r.days]),
    [
      ['new', ['X', 'R']],
      ['3', ['S', '']],
    ],
  )
  assert.equal(result.rows[0].phone, '01111111')
  assert.equal(result.rows[1].phone, '')
  assert.equal(result.rows[1].workerId, '—')
  assert.deepEqual(result.colors, { X: '#123456' })
})
