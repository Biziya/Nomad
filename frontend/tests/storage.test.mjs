import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, persist } from '../src/shared/storage.ts'

const schedule = 'nomad.schedule.2026'
const team = 'nomad.team'
const codes = 'nomad.codes'
function fake() {
  const data = new Map()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  }
}
test('missing keys are empty and reads never write defaults', () => {
  const db = fake()
  const store = openStore(db)
  assert.deepEqual(store.initial[schedule], {})
  assert.deepEqual(store.initial[codes], [])
  assert.equal(db.getItem(team), null)
})
test('read legacy team without modifying saved bytes', () => {
  const db = fake()
  const old = {
    departments: ['A'],
    workers: [
      {
        department: 'A',
        surname: 'X',
        givenName: 'Y',
        register: '123',
        phone: '',
      },
    ],
  }
  const raw = JSON.stringify(old, null, 2)
  db.setItem(team, raw)
  assert.deepEqual(openStore(db).initial[team], old)
  assert.equal(db.getItem(team), raw)
})
for (const [key, raw] of [
  [team, '{'],
  [team, 'null'],
  [team, '{"teams":[]}'],
  [codes, '[{}]'],
  [schedule, '{"a-0":3}'],
  [schedule, '[]'],
]) {
  test('refuse damaged ' + key + ' ' + raw, () => {
    const db = fake()
    db.setItem(key, raw)
    assert.throws(() => openStore(db))
    assert.equal(db.getItem(key), raw)
  })
}
test('damaged relationships never hide workers or reassign their schedules', () => {
  const db = fake()
  const worker = {
    id: 'original',
    department: 'A',
    team: 'East',
    surname: 'Test',
    givenName: 'One',
    register: 'NEW',
    phone: '',
  }
  const roster = {
    departments: ['A'],
    teams: [{ department: 'A', name: 'East' }],
    workers: [worker],
  }
  db.setItem(schedule, '{"original-1":"S"}')
  for (const damaged of [
    { ...roster, teams: undefined },
    { ...roster, teams: [] },
    { ...roster, departments: [] },
    { ...roster, workers: [worker, { ...worker, register: 'OTHER' }] },
    { ...roster, workers: [{ ...worker, id: '' }] },
  ]) {
    const raw = JSON.stringify(damaged)
    db.setItem(team, raw)
    assert.throws(() => openStore(db))
    assert.equal(db.getItem(team), raw)
    assert.equal(db.getItem(schedule), '{"original-1":"S"}')
  }
})

test('quota failure leaves previous data and permits retry', () => {
  const db = fake(),
    store = openStore(db)
  store.save(schedule, { 'one-0': 'S' })
  const write = db.setItem
  db.setItem = () => {
    throw new Error('quota')
  }
  assert.throws(() => store.save(schedule, {}))
  db.setItem = write
  assert.deepEqual(openStore(db).initial[schedule], { 'one-0': 'S' })
  store.save(schedule, {})
  assert.deepEqual(openStore(db).initial[schedule], {})
})
test('another tab cannot silently replace newer edits or dependent keys', () => {
  const db = fake(),
    first = openStore(db),
    second = openStore(db)
  first.save(schedule, { 'one-0': 'AL' })
  assert.throws(() => second.save(schedule, {}))
  assert.throws(() => second.save(codes, []))
  assert.deepEqual(openStore(db).initial[schedule], { 'one-0': 'AL' })
})
test('denied storage reports a read failure', () => {
  assert.throws(() =>
    openStore({
      getItem() {
        throw Error('blocked')
      },
    }),
  )
})

test('current teams, custom codes and cleared schedule cells survive reload', () => {
  const db = fake(),
    store = openStore(db)
  const roster = {
    departments: ['A'],
    teams: [{ name: 'East', department: 'A' }],
    workers: [
      {
        id: 'stable-id',
        department: 'A',
        team: 'East',
        surname: 'X',
        givenName: 'Y',
        register: '123',
        phone: '',
      },
    ],
  }
  const custom = [
    { code: 'TEST', mn: 'Жишээ', en: 'Example', color: '#123456' },
  ]
  const edits = { 'stable-id-0': '', 'stable-id-364': 'TEST' }
  store.save(team, roster)
  store.save(codes, custom)
  store.save(schedule, edits)
  assert.deepEqual(openStore(db).initial, {
    [team]: roster,
    [codes]: custom,
    [schedule]: edits,
  })
})
test('an incomplete current worker is never downgraded to a legacy register ID', () => {
  const db = fake()
  db.setItem(
    team,
    JSON.stringify({
      departments: ['A'],
      teams: [],
      workers: [
        {
          department: 'A',
          surname: 'X',
          givenName: 'Y',
          register: 'A',
          phone: '',
        },
      ],
    }),
  )
  assert.throws(() => openStore(db))
})

test('save failures report quota and stale writes without reporting success', () => {
  const db = fake()
  const store = openStore(db)
  const errors = []
  const report = (message) => errors.push(message)
  assert.equal(persist(store, codes, [], report), true)
  assert.deepEqual(errors, [])
  db.setItem(team, '{}')
  assert.equal(persist(store, codes, [], report), false)
  assert.match(errors.pop(), /Another tab/)
  const failed = openStore({
    getItem: () => null,
    setItem() {
      throw new DOMException('full', 'QuotaExceededError')
    },
  })
  assert.equal(persist(failed, codes, [], report), false)
  assert.match(errors.pop(), /full/)
})

test('refresh compares against the latest local save and accepts a complete external snapshot', () => {
  const db = fake()
  const current = openStore(db)
  current.save(schedule, { 'worker-1': 'AL' })
  assert.equal(current.refresh(), null)
  const external = openStore(db)
  external.save(codes, [
    { code: 'NEW', en: 'Example', mn: 'Example', color: '#00886c' },
  ])
  external.save(schedule, { 'worker-1': 'NEW' })
  const next = current.refresh()
  assert.equal(next.initial[schedule]['worker-1'], 'NEW')
  assert.equal(next.initial[codes][0].code, 'NEW')
  assert.throws(() => current.save(schedule, {}))
  next.save(schedule, { 'worker-1': 'S' })
  assert.equal(next.refresh(), null)
})

test('invalid or inaccessible refresh leaves the previous snapshot and stored bytes alone', () => {
  const db = fake()
  const current = openStore(db)
  const before = { 'worker-1': 'S' }
  current.save(schedule, before)
  db.setItem(team, '{')
  assert.throws(() => current.refresh(), /invalid/i)
  assert.equal(db.getItem(team), '{')
  assert.deepEqual(JSON.parse(db.getItem(schedule)), before)
  assert.throws(() => current.save(schedule, {}))
  db.setItem(team, null)
  assert.equal(current.refresh(), null)
  db.getItem = () => {
    throw Error('blocked')
  }
  assert.throws(() => current.refresh(), /blocked/)
})
