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

const pages: { route: Route; label: string; icon: ReactNode }[] = [
  { route: 'schedule', label: 'Schedule', icon: <CalendarDays /> },
  { route: 'people', label: 'People & teams', icon: <Users /> },
  { route: 'import', label: 'Import', icon: <FileUp /> },
  { route: 'settings', label: 'Settings', icon: <Settings /> },
]

/** The left sidebar: the pages this role may open, Online or Offline, and the version. */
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
        <svg viewBox="0 0 36 34" aria-hidden="true">
          <path
            fill="#00886c"
            d="M0 29 14 4h7L7 29zm11 0L23 8l13 21h-8l-5-9-5 9z"
          />
        </svg>
        <span>Nomad</span>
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
      <BackendStatus />
      <small className="border-0 text-left text-[11px] text-subtle min-[691px]:border-t min-[691px]:border-solid min-[691px]:border-line min-[691px]:pt-4">
        v0.0.0.1
      </small>
    </aside>
  )
}

function BackendStatus() {
  const [online, setOnline] = useState<boolean | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const response = await fetch('/api/health', {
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
      className="flex items-center gap-2 py-3 text-[12px] font-medium text-muted [.compact_&]:justify-center"
    >
      <i aria-hidden="true" className={'size-2 rounded-full ' + dot} />
      <div className="[.compact_&]:sr-only">{label}</div>
    </div>
  )
}
