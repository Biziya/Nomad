import type { Me } from './websiteAccess'

/**
 * The orange bar's text while the backend's local developer sign-in is on
 * (backend/Auth/README.md, "Access and roles"); null otherwise.
 */
export function devModeBanner(me: Me | null | undefined): string | null {
  if (me?.authMode !== 'local-dev') return null
  return `LOCAL DEVELOPMENT MODE — signed in as ${me.name} (${me.account}, ${me.role || 'no role'}) · AD login bypassed`
}
