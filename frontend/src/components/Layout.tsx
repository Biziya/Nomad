import {
  CalendarDays,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  CircleHelp,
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
      <small className="version">v0.0.0.1</small>
    </aside>
  )
}
export function Header({
  role,
  setRole,
  showHelp,
  settings,
}: {
  role: string
  setRole: (r: string) => void
  showHelp: (v: boolean) => void
  settings: boolean
}) {
  return (
    <header className="line">
      <h1>{settings ? 'Settings' : 'Employee schedule'}</h1>
      <div className="actions">
        <button
          aria-label="Help"
          className="help"
          onClick={() => showHelp(true)}
        >
          <CircleHelp />
        </button>
        <button
          aria-label="User information"
          className="profile"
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
        <label>
          Access level
          <select
            value={role}
            onChange={(e) => {
              try {
                sessionStorage.setItem('nomad.previewRole', e.target.value)
              } catch {
                alert('Access preview will reset when you reload.')
              }
              setRole(e.target.value)
            }}
          >
            {['Developer', 'Manager', 'Guest'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <small>Preview · Saved in this browser</small>
      </div>
    </header>
  )
}
