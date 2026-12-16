import { useEffect, useRef, useState } from 'react'

type Me = { name: string; account: string; domain: string; verifiedAt: string }

const ROLES = ['Developer', 'Manager', 'Guest']

/** Asks the backend who it runs as. Null while unknown or offline. */
function useMe() {
  const [me, setMe] = useState<Me | null>(null)
  const load = useRef<() => void>(() => {})
  useEffect(() => {
    const controller = new AbortController()
    load.current = async () => {
      try {
        const response = await fetch('/api/me', {
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(4000),
          ]),
        })
        if (!response.ok) throw new Error(String(response.status))
        setMe((await response.json()) as Me)
      } catch {
        if (!controller.signal.aborted) setMe(null)
      }
    }
    load.current()
    return () => controller.abort()
  }, [])
  return { me, reload: () => load.current() }
}

const initials = (name?: string) =>
  name ? name.trim().slice(0, 2).toUpperCase() : '?'

export function UserCard({
  role,
  setRole,
}: {
  role: string
  setRole: (r: string) => void
}) {
  const { me, reload } = useMe()
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = card.current
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') reload()
    }
    element?.addEventListener('toggle', onToggle)
    return () => element?.removeEventListener('toggle', onToggle)
  })
  const verified = me
    ? new Date(me.verifiedAt).toLocaleString()
    : 'Not verified'
  return (
    <>
      <button
        aria-label="User information"
        className="profile size-[39px] rounded-full border border-solid border-[#b7e8d7] bg-[#d7f2e9] font-[680] text-[#00684f] hover:shadow-[0_0_0_4px_#effaf5] max-[691px]:size-[32px]"
        popoverTarget="account"
      >
        {initials(me?.name)}
      </button>
      <div popover="auto" id="account" ref={card}>
        <div className="user-head">
          <span aria-hidden="true" className="user-avatar">
            {initials(me?.name)}
          </span>
          <strong>{me?.name ?? 'Unknown user'}</strong>
        </div>
        <dl>
          <dt>Account</dt>
          <dd>{me?.account ?? '—'}</dd>
          <dt>Domain</dt>
          <dd>{me?.domain ?? '—'}</dd>
          <dt>
            <label htmlFor="access-level">Access level</label>
          </dt>
          <dd className="access-level">
            <select
              id="access-level"
              title="Change access level"
              value={role}
              onChange={(e) => {
                e.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
                setRole(e.target.value)
              }}
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </dd>
          <dt>Last verified</dt>
          <dd>{verified}</dd>
        </dl>
      </div>
    </>
  )
}
