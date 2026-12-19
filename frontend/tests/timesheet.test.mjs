import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blockingErrors,
  cleanFixes,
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
    skipped: 1,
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
    'GEOS · 21 Nov – 31 Dec 2026 (41 days) · 57 people (50 update, 5 new, 1 skipped, 1 with errors) · 3 warnings · 1 error',
  )
})

test('the saved message gives the period, people and day entries', () => {
  assert.equal(
    savedMessage({ first: '2026-11-21', last: '2026-12-31', people: 55, days: 2255 }),
    'Timesheet 21 Nov – 31 Dec 2026 saved — 55 people, 2,255 day entries',
  )
})

test('a duplicate code blocks the save; a fixed missing surname no longer does', () => {
  const nameless = {
    row: 15,
    employeeCode: 'AMNS070',
    givenName: 'Bold',
    surname: '',
  }
  const p = preview({
    people: [nameless],
    problems: [
      problem('error', 17, 'Row 17: employee code AMNS146 is also used on row 13.', 13),
      problem('error', 15, 'Row 15 (Bold): enter both a given name and a surname.'),
      problem('warning', 16, 'Row 16: no employee code.'),
    ],
  })
  assert.equal(blockingErrors(p, {}).length, 2)
  const fixes = { AMNS070: { givenName: 'Bold', surname: ' BAATAR ' } }
  assert.deepEqual(
    blockingErrors(p, fixes).map((x) => x.row),
    [17],
  )
  assert.deepEqual(cleanFixes({ ...fixes, AMNS071: { givenName: 'A', surname: ' ' } }), {
    AMNS070: { givenName: 'Bold', surname: 'BAATAR' },
  })
})
