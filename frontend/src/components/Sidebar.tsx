import { useState, useEffect, type ReactNode } from 'react'
import {
  CalendarDays,
  FileUp,
  Settings,
  Users,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { allowed, type Route } from '../app/route'
import { apiUrl } from '../shared/apiBase'

const pages: { route: Route; label: string; icon: ReactNode }[] = [
  { route: 'schedule', label: 'Schedule', icon: <CalendarDays /> },
  { route: 'people', label: 'People & teams', icon: <Users /> },
  { route: 'import', label: 'Import', icon: <FileUp /> },
  { route: 'settings', label: 'Settings', icon: <Settings /> },
]

/**
 * The left sidebar: "Team Planning" (a T in a green square when collapsed),
 * the pages this role may open, then Online or Offline and the version on one row.
 */
export function Sidebar({
  collapsed,
  toggle,
  guest,
  manager,
  route,
}: {
  collapsed: boolean
  toggle: (v: boolean) => void
  guest: boolean
  manager: boolean
  route: Route
}) {
  return (
    <aside>
      <button
        className="brand"
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        onClick={() => toggle(!collapsed)}
      >
        <b className="brand-mark" aria-hidden="true">
          T
        </b>
        <span>Team Planning</span>
        {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
      </button>
      <nav>
        {pages
          .filter((p) => allowed(p.route, { guest, manager }))
          .map((p) => (
            <a
              key={p.route}
              href={'#' + p.route}
              aria-label={p.label}
              aria-current={p.route === route ? 'page' : undefined}
              className={p.route === route ? 'active' : ''}
            >
              {p.icon}
              <span>{p.label}</span>
            </a>
          ))}
      </nav>
      <div className="sidebar-foot">
        <BackendStatus />
        <span className="text-[11px] text-subtle">v0.1.0.0</span>
      </div>
    </aside>
  )
}

function BackendStatus() {
  const [online, setOnline] = useState<boolean | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const response = await fetch(apiUrl('/api/health'), {
          credentials: 'include',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(4000),
          ]),
        })
        setOnline(response.status === 204)
      } catch {
        if (!controller.signal.aborted) setOnline(false)
      }
    }
    check()
    const timer = window.setInterval(check, 15000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [])
  const label = online === null ? 'Checking…' : online ? 'Online' : 'Offline'
  const dot =
    online === null ? 'bg-muted' : online ? 'bg-green-600' : 'bg-red-600'
  return (
    <div
      role="status"
      title={'Backend · ' + label}
      className="flex items-center gap-2 text-[12px] font-medium text-muted [.compact_&]:justify-center"
    >
      <i aria-hidden="true" className={'size-2 rounded-full ' + dot} />
      <div className="[.compact_&]:sr-only">{label}</div>
    </div>
  )
}
