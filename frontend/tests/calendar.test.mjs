import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dateOf,
  daysIn,
  indexOf,
  monthDays,
  stepMonth,
} from '../src/schedule/calendar.ts'

test('a leap year has 366 days', () => {
  assert.equal(daysIn(2026), 365)
  assert.equal(daysIn(2027), 365)
  assert.equal(daysIn(2028), 366)
  assert.equal(daysIn(2100), 365)
  assert.equal(daysIn(2000), 366)
})

test('stepping past December opens January of the next year', () => {
  assert.deepEqual(stepMonth(2026, 11, 1), { year: 2027, month: 0 })
  assert.deepEqual(stepMonth(2027, 0, -1), { year: 2026, month: 11 })
  assert.deepEqual(stepMonth(2026, 5, 1), { year: 2026, month: 6 })
})

test('month days follow the year shown', () => {
  assert.equal(monthDays(2027, 1).length, 28)
  const feb = monthDays(2028, 1)
  assert.equal(feb.length, 29)
  assert.equal(feb[28].index, 59)
  const dec = monthDays(2028, 11)
  assert.equal(dec.at(-1).index, 365)
  // 1 Jan 2027 is a Friday.
  assert.equal(monthDays(2027, 0)[0].label, 'Fr')
})

test('date inputs map to day indexes of the year', () => {
  assert.equal(dateOf(2027, 0), '2027-01-01')
  assert.equal(dateOf(2028, 365), '2028-12-31')
  assert.equal(indexOf(2027, '2027-01-04'), 3)
  assert.equal(indexOf(2028, '2028-12-31'), 365)
  assert.equal(indexOf(2027, '2026-12-31'), null)
  assert.equal(indexOf(2027, ''), null)
})
