import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blockingErrors,
  period,
  savedMessage,
  showDate,
  summaryLine,
} from '../src/import/timesheet.ts'

const problem = (level, row, message, otherRow = null) => ({
  level,
  message,
  sheet: 'Nov-Dec',
  row,
  column: null,
  date: null,
  value: null,
  otherRow,
})

const preview = (over = {}) => ({
  fileName: '20261121-20261231_GEOS_.xlsx',
  sheet: 'Nov-Dec',
  first: '2026-11-21',
  last: '2026-12-31',
  countedLast: '2026-12-20',
  department: 'GEOS',
  departments: ['GEOLOGY'],
  days: Array.from({ length: 41 }, () => ({})),
  people: [],
  codes: [],
  allowances: [],
  problems: [],
  counts: {
    people: 57,
    new: 5,
    update: 10,
    same: 40,
    skipped: 0,
    errors: 1,
    warnings: 3,
    days: 55 * 41,
  },
  ...over,
})

test('dates and periods read like 21 Nov – 31 Dec 2026', () => {
  assert.equal(showDate('2026-11-21'), '21 Nov 2026')
  assert.equal(period('2026-11-21', '2026-12-31'), '21 Nov – 31 Dec 2026')
  assert.equal(period('2026-12-21', '2027-01-31'), '21 Dec 2026 – 31 Jan 2027')
})

test('the summary line counts people, days, warnings and errors', () => {
  assert.equal(
    summaryLine(preview(), 'GEOS'),
    'GEOS · 21 Nov – 31 Dec 2026 (41 days) · 57 people (50 update, 5 new, 2 with errors) · 3 warnings · 1 error',
  )
})

test('the saved message gives the period, people and day entries', () => {
  assert.equal(
    savedMessage({ first: '2026-11-21', last: '2026-12-31', people: 55, days: 2255 }),
    'Timesheet 21 Nov – 31 Dec 2026 saved — 55 people, 2,255 day entries',
  )
})

test('only errors block the save', () => {
  const p = preview({
    problems: [
      problem('error', 17, 'Row 17: employee code AMNS146 is also used on row 13.', 13),
      problem('warning', 16, 'Row 16: the file says 3, the app counts 2.'),
    ],
  })
  assert.deepEqual(
    blockingErrors(p).map((x) => x.row),
    [17],
  )
  assert.equal(blockingErrors(preview()).length, 0)
})
