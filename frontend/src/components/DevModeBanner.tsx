import { TriangleAlert } from 'lucide-react'
import { devModeBanner } from '../app/devMode'
import type { Me } from '../app/websiteAccess'

/** An orange bar on every page while the local developer sign-in is on. */
export function DevModeBanner({ me }: { me: Me | null | undefined }) {
  const text = devModeBanner(me)
  if (!text) return null
  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-2 bg-orange-500 px-3 py-1 text-center text-[12px] font-[650] text-white"
    >
      <TriangleAlert className="size-3.5 shrink-0" />
      {text}
    </div>
  )
}
