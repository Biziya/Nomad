import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readSheet } from 'read-excel-file/node'
import { parseTeam } from '../src/team/team.ts'

const workbook = await readFile(
  new URL('./fixtures/example.xlsx', import.meta.url),
)
test('first Excel sheet preserves text IDs, team and phone', async () => {
  const sheet = await readSheet(workbook, 1)
  const {
    workers: [w],
  } = parseTeam(sheet, [], [])
  assert.equal(w.register, '00123')
  assert.equal(w.phone, '00456')
  assert.equal(w.team, 'Sample')
  assert.throws(() => parseTeam(sheet, [], ['00123']), /duplicate/)
})
test('a truncated workbook fails before preview', async () => {
  await assert.rejects(async () => readSheet(workbook.subarray(0, 30), 1))
})
