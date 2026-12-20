import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY,
  applyFilters,
  setFilter,
  sortRows,
  valuesFor,
} from '../src/shared/columnFilters.ts'

const rows = [
  { dept: 'GEOS', team: 'GEOLOGY', title: 'Geologist' },
  { dept: 'GEOS', team: 'HYDROGEOLOGY', title: '' },
  { dept: 'MINE', team: 'DRILLING', title: 'Driller' },
  { dept: 'MINE', team: 'GEOLOGY', title: '  ' },
]
const columns = {
  dept: (r) => r.dept,
  team: (r) => r.team,
  title: (r) => r.title,
}

test('a menu lists unique values A–Z with (Empty) first', () => {
  assert.deepEqual(valuesFor(rows, columns, {}, 'team'), [
    'DRILLING',
    'GEOLOGY',
    'HYDROGEOLOGY',
  ])
  assert.deepEqual(valuesFor(rows, columns, {}, 'title'), [
    EMPTY,
    'Driller',
    'Geologist',
  ])
})

test('a menu follows the other filters, not its own', () => {
  const filters = { dept: ['GEOS'], team: ['GEOLOGY'] }
  // With Department = GEOS, Team lists only GEOS teams…
  assert.deepEqual(valuesFor(rows, columns, filters, 'team'), [
    'GEOLOGY',
    'HYDROGEOLOGY',
  ])
  // …and Department still lists every department that has a GEOLOGY team.
  assert.deepEqual(valuesFor(rows, columns, filters, 'dept'), ['GEOS', 'MINE'])
})

test('filters work together (AND), and blanks match (Empty)', () => {
  assert.deepEqual(
    applyFilters(rows, columns, { dept: ['MINE'], team: ['GEOLOGY'] }),
    [rows[3]],
  )
  assert.deepEqual(applyFilters(rows, columns, { title: [EMPTY] }), [
    rows[1],
    rows[3],
  ])
  assert.deepEqual(applyFilters(rows, columns, {}), rows)
})

test('choosing everything removes a filter', () => {
  const on = setFilter({}, 'team', ['GEOLOGY'])
  assert.deepEqual(on, { team: ['GEOLOGY'] })
  assert.deepEqual(setFilter(on, 'team', null), {})
})

test('sorting goes A–Z or Z–A with blanks last', () => {
  const sorted = sortRows(rows, columns, { key: 'title', down: false })
  assert.deepEqual(
    sorted.map((r) => r.title),
    ['Driller', 'Geologist', '', '  '],
  )
  const down = sortRows(rows, columns, { key: 'team', down: true })
  assert.equal(down[0].team, 'HYDROGEOLOGY')
  assert.equal(sortRows(rows, columns, null), rows)
})
