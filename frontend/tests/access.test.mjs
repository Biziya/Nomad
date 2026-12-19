import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { ACCESS_KEY, accessScreen, checkWebsiteAccess } from '../src/app/websiteAccess.ts'
import { shownRole } from '../src/app/roles.ts'

// A stand-in for the browser's localStorage and for GET /api/me.
const stored = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: (key) => stored.delete(key),
  },
})

let calls = []
function answer(status, body) {
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (status === 'offline') throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(body), { status })
  }
}

const member = {
  name: 'Bat.Erdene',
  account: 'BDOM\\Bat.Erdene',
  domain: 'BDOM',
  role: 'Developer',
  verifiedAt: '2026-12-19T08:00:00Z',
  isAuthorized: true,
  accessGroup: 'BDOM\\Nomad_Users',
}
const outsider = { ...member, account: 'BDOM\\Other', role: '', isAuthorized: false }

beforeEach(() => {
  stored.clear()
  calls = []
})

test('a member sees the app with the role from /api/me', async () => {
  answer(200, member)
  const access = await checkWebsiteAccess()
  assert.equal(accessScreen(access), 'app')
  assert.equal(access.source, 'backend')
  assert.equal(shownRole(access.me.role, null), 'Developer')
})

test('a non-member sees the warning window with their account, never the app', async () => {
  answer(200, outsider)
  const access = await checkWebsiteAccess()
  assert.equal(accessScreen(access), 'denied')
  assert.equal(access.me.account, 'BDOM\\Other')
  assert.equal(access.me.accessGroup, 'BDOM\\Nomad_Users')
})

test('/api/me is called with credentials', async () => {
  answer(200, member)
  await checkWebsiteAccess()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/me')
  assert.equal(calls[0].options.credentials, 'include')
})

test('a missing isAuthorized means allowed', async () => {
  const { isAuthorized: _, accessGroup: __, ...older } = member
  answer(200, older)
  const access = await checkWebsiteAccess()
  assert.equal(accessScreen(access), 'app')
})

for (const failure of ['offline', 401, 503]) {
  test(`unreachable (${failure}) with no saved answer is unverified`, async () => {
    answer(failure, {})
    const access = await checkWebsiteAccess()
    assert.equal(accessScreen(access), 'unverified')
    assert.equal(access.me, null)
  })
}

test('unreachable with a saved allowed answer opens the app', async () => {
  answer(200, member)
  await checkWebsiteAccess()
  const saved = JSON.parse(stored.get(ACCESS_KEY))
  assert.deepEqual(Object.keys(saved).sort(), ['account', 'isAuthorized', 'lastUpdated', 'name', 'role'])

  answer('offline', {})
  const access = await checkWebsiteAccess()
  assert.equal(accessScreen(access), 'app')
  assert.equal(access.source, 'cache')
  assert.equal(access.me.role, 'Developer')
})

test('a saved denied answer keeps the warning window while offline', async () => {
  answer(200, outsider)
  await checkWebsiteAccess()
  answer('offline', {})
  assert.equal(accessScreen(await checkWebsiteAccess()), 'denied')
})

test('a broken saved answer is ignored', async () => {
  stored.set(ACCESS_KEY, '{not json')
  answer('offline', {})
  assert.equal(accessScreen(await checkWebsiteAccess()), 'unverified')
})

test('Check again recovers once the backend answers', async () => {
  answer('offline', {})
  assert.equal(accessScreen(await checkWebsiteAccess()), 'unverified')
  answer(200, member)
  assert.equal(accessScreen(await checkWebsiteAccess()), 'app')
})

test('nothing is shown until the first check has finished', () => {
  assert.equal(accessScreen(null), 'checking')
})
