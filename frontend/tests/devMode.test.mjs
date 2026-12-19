import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchMe } from '../src/app/websiteAccess.ts'
import { devModeBanner } from '../src/app/devMode.ts'

const me = {
  name: 'Local Developer',
  account: 'DESKTOP-1\\bek',
  domain: 'DESKTOP-1',
  role: 'Developer',
  verifiedAt: '2026-12-19T08:00:00Z',
  isAuthorized: true,
  accessGroup: '',
  authMode: 'local-dev',
}

function answer(body) {
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status: 200 })
}

test('the local developer sign-in shows the orange banner text', () => {
  assert.equal(
    devModeBanner(me),
    'LOCAL DEVELOPMENT MODE — signed in as Local Developer (DESKTOP-1\\bek, Developer) · AD login bypassed',
  )
})

test('an AD sign-in, an open check or no answer shows no banner', () => {
  assert.equal(devModeBanner({ ...me, authMode: 'ad-groups' }), null)
  assert.equal(devModeBanner({ ...me, authMode: 'open' }), null)
  assert.equal(devModeBanner(null), null)
})

test('a local developer with no role still sees the banner', () => {
  assert.equal(
    devModeBanner({ ...me, role: '', isAuthorized: false }),
    'LOCAL DEVELOPMENT MODE — signed in as Local Developer (DESKTOP-1\\bek, no role) · AD login bypassed',
  )
})

test('authMode comes from /api/me, and an older API means AD groups', async () => {
  answer(me)
  assert.equal((await fetchMe()).authMode, 'local-dev')
  const { authMode: _, ...older } = me
  answer(older)
  assert.equal((await fetchMe()).authMode, 'ad-groups')
})
