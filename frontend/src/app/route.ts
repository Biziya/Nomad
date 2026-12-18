/** The pages, one per address: #schedule, #people, #import and #settings. */
export type Route = 'schedule' | 'people' | 'import' | 'settings'

const routes: Route[] = ['schedule', 'people', 'import', 'settings']

export function routeOf(hash: string): Route {
  const name = hash.replace(/^#/, '') as Route
  return routes.includes(name) ? name : 'schedule'
}

/** Settings is for everyone but guests; People and Import are for managers. */
export function allowed(
  route: Route,
  role: { guest: boolean; manager: boolean },
) {
  if (route === 'settings') return !role.guest
  if (route === 'people' || route === 'import') return role.manager
  return true
}

/** The header title of each page. */
export const titles: Record<Route, string> = {
  schedule: 'Employee schedule',
  people: 'People & teams',
  import: 'Import',
  settings: 'Settings',
}
