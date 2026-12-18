import { useEffect, useRef } from 'react'
import { Dropdown } from './Dropdown'
import { reloadMe, useMe } from '../app/account'
import { previewRoles } from '../app/roles'

const initials = (name?: string) =>
  name ? name.trim().slice(0, 2).toUpperCase() : '?'

/**
 * Who is signed in, with their role. Development builds can preview a
 * lower role; other builds only show the real one.
 */
export function UserCard({
  role,
  setRole,
}: {
  role: string
  setRole: (r: string) => void
}) {
  const me = useMe()
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = card.current
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') void reloadMe()
    }
    element?.addEventListener('toggle', onToggle)
    return () => element?.removeEventListener('toggle', onToggle)
  })
  const verified = me
    ? new Date(me.verifiedAt).toLocaleString()
    : 'Not signed in'
  const choices = previewRoles(me?.role)
  return (
    <>
      <span className="signed-in" title={me?.account}>
        {me ? me.name : 'Not signed in'}
      </span>
      <button
        aria-label="User information"
        className="profile size-[39px] rounded-full border border-solid border-primary-line bg-primary-tint font-[680] text-primary-hover hover:shadow-[0_0_0_4px_var(--color-primary-soft)] max-[691px]:size-[32px]"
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
          <dd>{me?.domain || '—'}</dd>
          <dt>
            {import.meta.env.DEV && choices.length > 1 ? (
              <label htmlFor="access-level">Access level</label>
            ) : (
              'Access level'
            )}
          </dt>
          <dd className="access-level">
            {import.meta.env.DEV && choices.length > 1 ? (
              <Dropdown
                id="access-level"
                value={role}
                options={choices.map((r) => ({ value: r }))}
                onChange={(r) => {
                  document
                    .getElementById('access-level')
                    ?.closest<HTMLElement>('[popover]')
                    ?.hidePopover()
                  setRole(r)
                }}
              />
            ) : (
              role
            )}
          </dd>
          <dt>Last verified</dt>
          <dd>{verified}</dd>
        </dl>
      </div>
    </>
  )
}
