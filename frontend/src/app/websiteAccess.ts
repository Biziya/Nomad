/*
 * Whether the signed-in Windows user may use Nomad: only members of the
 * backend's AD access, Developer or Manager groups (see backend/Auth/README.md).
 *
 * The backend decides and enforces it: every data call from a non-member is
 * 403. This only chooses what the screen shows. The answer comes from
 * GET /api/me (`isAuthorized`).
 *
 * The last answer is kept in localStorage ("nomad.access") and used only
 * while the backend can't be reached. It never unlocks data. Someone never
 * verified on this browser is "unverified" until the backend answers.
 */

/** GET /api/me: the signed-in Windows account, its role and whether it may use Nomad. */
export type Me = {
  name: string
  account: string
  domain: string
  role: string
  verifiedAt: string
  isAuthorized: boolean
  /** The AD group to ask IT for; "" when the check is off. */
  accessGroup: string
  /** local-dev: signed in by the local developer bypass; ad-groups or open: Windows sign-in. */
  authMode: string
}

export type WebsiteAccess = {
  status: 'allowed' | 'denied' | 'unverified'
  me: Me | null
  /** backend: answered just now; cache: last answer, backend unreachable. */
  source: 'backend' | 'cache' | 'none'
}

type Saved = {
  name: string
  account: string
  role: string
  isAuthorized: boolean
  lastUpdated: string
}

export const ACCESS_KEY = 'nomad.access'

/**
 * Asks the API who is signed in. Throws when offline, signed out (401) or failing (5xx).
 * `base` is the API origin (src/shared/apiBase.ts); "" is the same origin.
 */
export async function fetchMe(base = ''): Promise<Me> {
  const response = await fetch(base + '/api/me', {
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(String(response.status))
  const body = (await response.json()) as Partial<Me>
  return {
    name: body.name ?? '',
    account: body.account ?? '',
    domain: body.domain ?? '',
    role: body.role ?? '',
    verifiedAt: body.verifiedAt ?? new Date().toISOString(),
    // An older API without the field let every signed-in user in.
    isAuthorized: body.isAuthorized ?? true,
    accessGroup: body.accessGroup ?? '',
    authMode: body.authMode ?? 'ad-groups',
  }
}

function save(me: Me) {
  try {
    localStorage.setItem(
      ACCESS_KEY,
      JSON.stringify({
        name: me.name,
        account: me.account,
        role: me.role,
        isAuthorized: me.isAuthorized,
        lastUpdated: me.verifiedAt,
      } satisfies Saved),
    )
  } catch {
    // Private mode or storage full: the app still works online.
  }
}

function readSaved(): Me | null {
  try {
    const value = JSON.parse(localStorage.getItem(ACCESS_KEY) ?? 'null') as Partial<Saved> | null
    if (
      !value ||
      typeof value.account !== 'string' ||
      !value.account ||
      typeof value.isAuthorized !== 'boolean' ||
      typeof value.lastUpdated !== 'string'
    )
      return null
    const slash = value.account.lastIndexOf('\\')
    return {
      name: typeof value.name === 'string' ? value.name : value.account,
      account: value.account,
      domain: slash > 0 ? value.account.slice(0, slash) : '',
      role: typeof value.role === 'string' ? value.role : '',
      verifiedAt: value.lastUpdated,
      isAuthorized: value.isAuthorized,
      accessGroup: '',
      // Not saved: the banner shows only on an answer from the backend.
      authMode: '',
    }
  } catch {
    return null
  }
}

/** What the page shows: only "app" mounts the sidebar and loads data. */
export function accessScreen(access: WebsiteAccess | null) {
  if (!access) return 'checking'
  if (access.status === 'allowed') return 'app'
  return access.status
}

/** The backend's answer, else the saved one, else unverified. Never throws. */
export async function checkWebsiteAccess(base = ''): Promise<WebsiteAccess> {
  const me = await fetchMe(base).catch(() => null)
  if (me) {
    save(me)
    return { status: me.isAuthorized ? 'allowed' : 'denied', me, source: 'backend' }
  }
  const saved = readSaved()
  if (saved)
    return { status: saved.isAuthorized ? 'allowed' : 'denied', me: saved, source: 'cache' }
  return { status: 'unverified', me: null, source: 'none' }
}
