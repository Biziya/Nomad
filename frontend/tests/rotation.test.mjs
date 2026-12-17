import test from 'node:test'
import assert from 'node:assert/strict'
import {
  checkSteps,
  codeAt,
  cycleLength,
  presets,
  rotationCells,
} from '../src/schedule/rotation.ts'

const twoTwo = [
  { code: 'S', days: 2 },
  { code: 'R', days: 2 },
]
const person = (id, days = Array(365).fill('')) => ({ id, name: id, days })

test('a cycle repeats from its first step', () => {
  assert.equal(cycleLength(twoTwo), 4)
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((d) => codeAt(twoTwo, d)),
    ['S', 'S', 'R', 'R', 'S', 'S', 'R'],
  )
})

test('every preset uses known codes and adds up', () => {
  for (const p of presets)
    assert.equal(checkSteps(p.steps, ['S', 'R', 'R+T', 'S+T']), '')
  assert.equal(cycleLength(presets[1].steps), 28)
})

test('steps are checked in plain words', () => {
  assert.equal(checkSteps([], ['S']), 'Add at least one step.')
  assert.equal(
    checkSteps([{ code: '', days: 2 }], ['S']),
    'Step 1: choose a code.',
  )
  assert.equal(
    checkSteps([{ code: 'X', days: 2 }], ['S']),
    'Step 1: X is not a code.',
  )
  assert.equal(
    checkSteps([{ code: 'S', days: 0 }], ['S']),
    'Step 1: enter 1 to 366 days.',
  )
  assert.equal(
    checkSteps([{ code: 'S', days: 1.5 }], ['S']),
    'Step 1: enter 1 to 366 days.',
  )
})

test('fills a range for each person', () => {
  const { next, changed } = rotationCells({
    people: [person('1'), person('2')],
    cells: {},
    steps: twoTwo,
    start: 10,
    end: 14,
    overwrite: false,
  })
  assert.equal(changed, 10)
  assert.deepEqual(
    [10, 11, 12, 13, 14].map((d) => next['1-' + d]),
    ['S', 'S', 'R', 'R', 'S'],
  )
  assert.equal(next['2-14'], 'S')
  assert.equal(next['1-15'], undefined)
})

test('can start partway through the cycle', () => {
  const { next } = rotationCells({
    people: [person('1')],
    cells: {},
    steps: twoTwo,
    start: 0,
    end: 2,
    from: 2,
    overwrite: false,
  })
  assert.deepEqual([next['1-0'], next['1-1'], next['1-2']], ['R', 'R', 'S'])
})

test('keeps filled days unless told to overwrite', () => {
  const days = Object.assign(Array(365).fill(''), { 0: 'UB' })
  const args = {
    people: [person('1', days)],
    cells: { '1-1': 'V' },
    steps: twoTwo,
    start: 0,
    end: 3,
  }
  const kept = rotationCells({ ...args, overwrite: false })
  assert.equal(kept.next['1-0'], undefined)
  assert.equal(kept.next['1-1'], 'V')
  assert.equal(kept.changed, 2)
  const over = rotationCells({ ...args, overwrite: true })
  assert.deepEqual([over.next['1-0'], over.next['1-1']], ['S', 'S'])
  assert.equal(over.changed, 4)
})

test('a leap year fills its last day', () => {
  const { next } = rotationCells({
    people: [person('1', Array(366).fill(''))],
    cells: {},
    steps: twoTwo,
    start: 364,
    end: 365,
    overwrite: false,
  })
  assert.deepEqual([next['1-364'], next['1-365']], ['S', 'S'])
})
