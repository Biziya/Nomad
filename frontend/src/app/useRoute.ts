import { useEffect, useState } from 'react'
import { allowed, routeOf, type Route } from './route'

/**
 * Follows the address (#schedule, #people, #import, #settings). A page the
 * role may not open shows the schedule instead; the address is left alone,
 * so a reload keeps it while the role is still loading.
 */
export function useRoute(
  role: { guest: boolean; manager: boolean },
  onNavigate: () => void,
): Route {
  const [route, setRoute] = useState(() => routeOf(location.hash))
  // Listens once; onNavigate only calls state setters, which never change.
  useEffect(() => {
    const navigate = () => {
      onNavigate()
      setRoute(routeOf(location.hash))
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies, react-hooks/exhaustive-deps -- see above
  }, [])
  return allowed(route, role) ? route : 'schedule'
}
