import { RotateCw, ShieldAlert } from 'lucide-react'
import type { Me } from '../app/account'

/**
 * Shown instead of the whole app when the signed-in Windows user is not in
 * Nomad's AD groups: no sidebar, no data calls.
 */
export function AccessDenied({ me, retry }: { me: Me; retry: () => void }) {
  return (
    <main className="grid h-full place-items-center p-6">
      <section
        role="alert"
        className="grid max-w-[440px] justify-items-center gap-3 text-center"
      >
        <ShieldAlert className="size-10 text-red-600" />
        <h1 className="text-[20px] font-[680]">
          You don’t have access to Team Planning
        </h1>
        <p className="text-[14px]">
          Signed in as <strong>{me.account}</strong>
        </p>
        <p className="text-[13px] text-muted">
          Ask IT to add you to{' '}
          {me.accessGroup ? <strong>{me.accessGroup}</strong> : 'the Team Planning group'}.
          Then sign out of Windows and back in, and press Check again.
        </p>
        <button className="primary mt-2" onClick={retry}>
          <RotateCw className="size-4" /> Check again
        </button>
      </section>
    </main>
  )
}
