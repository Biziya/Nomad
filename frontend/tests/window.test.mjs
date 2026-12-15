import test from 'node:test'
import assert from 'node:assert/strict'
import { visibleRows, columnCodes, renderDays } from '../src/schedule/window.ts'

test('Tab can enter from either end and cross a window edge in both directions', () => {
  const range = { start: 200, end: 240 }
  const mounted = (row, focus = null) => renderDays(row, 500, range, focus)
  assert.ok(mounted(0) && mounted(499))
  assert.ok(mounted(200) && mounted(239))
  assert.ok(mounted(199, 200) && mounted(240, 239))
  assert.ok(mounted(1, 0) && mounted(498, 499))
  assert.ok(mounted(100, 100))
  assert.equal(mounted(100, 0), false)
  assert.ok(renderDays(100, 500, null, null))
})

const bounds = (n) => ({ top: n * 34, bottom: (n + 1) * 34 })
test('keep the first and last worker reachable with a buffer on both sides', () => {
  const first = visibleRows(500, bounds, 0, 680)
  assert.equal(first.start, 0)
  assert.ok(first.end > 20 && first.end < 100)
  const last = visibleRows(500, bounds, 16320, 17000)
  assert.ok(last.start < 480 && last.start > 400)
  assert.equal(last.end, 500)
})
test('measure real row edges including tall groups and partially visible rows', () => {
  const rect = (i) =>
    i === 0
      ? { top: 0, bottom: 3000 }
      : { top: 3000 + (i - 1) * 34, bottom: 3000 + i * 34 }
  const { start, end } = visibleRows(500, rect, 2999, 3035)
  assert.equal(start, 0)
  assert.ok(end >= 3)
})
test('month sizing includes offscreen overrides and ignores cleared codes', () => {
  const rows = [
    { id: 'a', days: ['', 'S', 'R'] },
    { id: 'b', days: ['', 'AL', 'S'] },
  ]
  assert.deepEqual(
    columnCodes(rows, [{ index: 1 }, { index: 2 }], {
      'a-1': '',
      'b-2': 'LONG+',
    }),
    [['AL'], ['R', 'LONG+']],
  )
})

test('small scrolls reuse the window until the viewport approaches its edge', () => {
  const initial = visibleRows(500, bounds, 0, 680)
  assert.equal(visibleRows(500, bounds, 68, 748, initial), initial)
  const next = visibleRows(500, bounds, 680, 1360, initial)
  assert.ok(next.end > 40)
  assert.ok(next.start < 20)
  assert.ok(visibleRows(500, bounds, 0, 680, next).start === 0)
})
test('a shorter filtered roster clamps a prior scroll range', () => {
  const prior = { start: 420, end: 500 }
  const range = visibleRows(200, bounds, 6200, 6800, prior)
  assert.ok(range.start < 182)
  assert.equal(range.end, 200)
})
