import { useState, useEffect, type ReactNode } from 'react'
import {
  CalendarDays,
  FileUp,
  Settings,
  Users,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
  History,
  RefreshCw,
} from 'lucide-react'
import { UserCard } from './UserCard'
import { allowed, type Route } from '../app/route'

const pages: { route: Route; label: string; icon: ReactNode }[] = [
  { route: 'schedule', label: 'Schedule', icon: <CalendarDays /> },
  { route: 'people', label: 'People & teams', icon: <Users /> },
  { route: 'import', label: 'Import', icon: <FileUp /> },
  { route: 'settings', label: 'Settings', icon: <Settings /> },
]

/** The header title of each page. */
export const titles: Record<Route, string> = {
  schedule: 'Employee schedule',
  people: 'People & teams',
  import: 'Import',
  settings: 'Settings',
}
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
export function Header({
  role,
  setRole,
  refresh,
  showHelp,
  showHistory,
  title,
  save,
}: {
  refresh: () => void
  role: string
  setRole: (r: string) => void
  showHelp: (v: boolean) => void
  /** Opens History; left out for guests. */
  showHistory?: () => void
  title: string
  /** Save and Discard; left out for guests. */
  save?: ReactNode
}) {
  return (
    <header className="line -mx-[26px] h-[76px] flex-none border-0 border-b border-solid border-line px-[26px] max-[981px]:-mx-[14px] max-[981px]:h-[60px] max-[981px]:px-[14px]">
      <h1 className="text-[23px] font-[680] tracking-[-0.75px] max-[691px]:text-[17px]">
        {title}
      </h1>
      <div className="actions">
        {save}
        <RefreshButton refresh={refresh} />
        {showHistory && (
          <button
            aria-label="History"
            title="History: who changed what"
            className="size-[38px] rounded-full text-muted hover:bg-hover max-[691px]:size-[32px]"
            onClick={showHistory}
          >
            <History className="mx-auto size-[22px]" />
          </button>
        )}
        <button
          aria-label="Help"
          className="size-[38px] rounded-full text-muted hover:bg-hover max-[691px]:size-[32px]"
          onClick={() => showHelp(true)}
        >
          <CircleHelp className="size-[23px]" />
        </button>
        <UserCard role={role} setRole={setRole} />
      </div>
    </header>
  )
}

function RefreshButton({ refresh }: { refresh: () => void }) {
  const [spinning, setSpinning] = useState(false)
  useEffect(() => {
    if (!spinning) return
    const timer = window.setTimeout(() => setSpinning(false), 600)
    return () => window.clearTimeout(timer)
  }, [spinning])
  return (
    <button
      type="button"
      title="Refresh data"
      aria-label="Refresh data"
      disabled={spinning}
      className="size-[38px] rounded-full text-muted hover:bg-primary-tint hover:text-primary disabled:opacity-100 max-[691px]:size-[32px]"
      onClick={() => {
        setSpinning(true)
        refresh()
      }}
    >
      <RefreshCw
        className={
          spinning
            ? 'size-[21px] motion-safe:animate-[spin_600ms_linear_1]'
            : 'size-[21px]'
        }
      />
    </button>
  )
}
