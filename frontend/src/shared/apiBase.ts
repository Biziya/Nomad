/**
 * Where the API lives. `npm run dev` always uses "" (same origin), so the
 * Vite proxy forwards /api to the local API with your Windows sign-in.
 * `npm run build` uses VITE_API_BASE_URL from .env.production, e.g. the
 * server's API at http://10.27.27.140:5275. Vite writes the value into
 * the build, so a new address needs a new build. No secrets here: anyone
 * can read the built JavaScript.
 */
type Env = { DEV?: boolean; VITE_API_BASE_URL?: string }

/** The API origin without a trailing slash; "" means same origin. */
export function apiBaseFrom(env: Env | undefined): string {
  if (!env || env.DEV) return ''
  return (env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
}

// import.meta.env is missing when the tests load this file in Node.
export const API_BASE = apiBaseFrom(import.meta.env as Env | undefined)

/** A full API address for a path such as /api/roster. */
export const apiUrl = (path: string) => API_BASE + path
