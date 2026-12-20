import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apiBaseFrom, apiUrl } from '../src/shared/apiBase.ts'

const server = 'http://10.27.27.140:5275'

test('npm run dev always calls the same origin, so the Vite proxy handles /api', () => {
  assert.equal(apiBaseFrom({ DEV: true, VITE_API_BASE_URL: server }), '')
})

test('a build calls the configured API, without a trailing slash', () => {
  assert.equal(apiBaseFrom({ DEV: false, VITE_API_BASE_URL: server }), server)
  assert.equal(apiBaseFrom({ DEV: false, VITE_API_BASE_URL: ` ${server}// ` }), server)
})

test('no setting, or no Vite at all, means the same origin', () => {
  assert.equal(apiBaseFrom({ DEV: false }), '')
  assert.equal(apiBaseFrom(undefined), '')
  assert.equal(apiUrl('/api/health'), '/api/health')
})

test('the production build points at the server API', () => {
  const env = readFileSync(new URL('../.env.production', import.meta.url), 'utf8')
  assert.match(env, /^VITE_API_BASE_URL=http:\/\/10\.27\.27\.140:5275$/m)
})
