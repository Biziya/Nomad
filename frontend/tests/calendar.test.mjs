import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dateOf,
  daysIn,
  indexOf,
  monthDays,
  monthGrid,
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

test('the month picker marks the month on screen and today', () => {
  const now = new Date(2026, 11, 17)
  const grid = monthGrid(2026, { year: 2026, month: 2 }, now)
  assert.equal(grid.length, 12)
  assert.deepEqual(
    grid.filter((m) => m.shown).map((m) => m.short),
    ['Mar'],
  )
  assert.deepEqual(
    grid.filter((m) => m.today).map((m) => m.name),
    ['December'],
  )
  // Another year: nothing on screen and no today.
  const next = monthGrid(2027, { year: 2026, month: 2 }, now)
  assert.equal(
    next.some((m) => m.shown || m.today),
    false,
  )
  assert.equal(monthGrid(2101, { year: 2026, month: 2 }, now)[0].disabled, true)
})
