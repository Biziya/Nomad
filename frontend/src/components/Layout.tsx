import { useState, useEffect } from 'react'
import {
  CalendarDays,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
  RefreshCw,
} from 'lucide-react'
export function Sidebar({
  collapsed,
  toggle,
  guest,
  settings,
}: {
  collapsed: boolean
  toggle: (v: boolean) => void
  guest: boolean
  settings: boolean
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
        <a
          href="#schedule"
          aria-label="Schedule"
          className={!settings ? 'active' : ''}
        >
          <CalendarDays />
          <span>Schedule</span>
        </a>
        {!guest && (
          <a
            href="#settings"
            aria-label="Settings"
            className={settings ? 'active' : ''}
          >
            <Settings />
            <span>Settings</span>
          </a>
        )}
      </nav>
      <BackendStatus />
      <small className="border-0 text-left text-[11px] text-[#84909b] min-[691px]:border-t min-[691px]:border-solid min-[691px]:border-line min-[691px]:pt-4">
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
  settings,
}: {
  refresh: () => void
  role: string
  setRole: (r: string) => void
  showHelp: (v: boolean) => void
  settings: boolean
}) {
  return (
    <header className="line -mx-[26px] h-[76px] flex-none border-0 border-b border-solid border-line px-[26px] max-[981px]:-mx-[14px] max-[981px]:h-[60px] max-[981px]:px-[14px]">
      <h1 className="text-[23px] font-[680] tracking-[-0.75px] max-[691px]:text-[17px]">
        {settings ? 'Settings' : 'Employee schedule'}
      </h1>
      <div className="actions">
        <RefreshButton refresh={refresh} />
        <button
          aria-label="Help"
          className="size-[38px] rounded-full text-[#536170] hover:bg-[#edf1f4] max-[691px]:size-[32px]"
          onClick={() => showHelp(true)}
        >
          <CircleHelp className="size-[23px]" />
        </button>
        <button
          aria-label="User information"
          className="profile size-[39px] rounded-full border border-solid border-[#b7e8d7] bg-[#d7f2e9] font-[680] text-[#00684f] hover:shadow-[0_0_0_4px_#effaf5] max-[691px]:size-[32px]"
          popoverTarget="account"
        >
          BK
        </button>
      </div>
      <div popover="auto" id="account">
        <strong>User information</strong>
        <dl>
          <dt>Domain</dt>
          <dd>{location.hostname}</dd>
          <dt>Username</dt>
          <dd>Bek</dd>
          <dt>Last verified</dt>
          <dd>Not verified</dd>
        </dl>
        <label className="mt-[17px] mb-[12px] grid gap-[7px] text-[13px]">
          Access level
          <select
            value={role}
            onChange={(e) => {
              e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
              setRole(e.target.value)
            }}
          >
            {['Developer', 'Manager', 'Guest'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <small className="text-muted">Preview</small>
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
      className="size-[38px] rounded-full text-[#536170] hover:bg-[#dcf3eb] hover:text-primary disabled:opacity-100 max-[691px]:size-[32px]"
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
