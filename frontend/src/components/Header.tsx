import { useState, useEffect, type ReactNode } from 'react'
import { CircleHelp, RefreshCw } from 'lucide-react'
import { UserCard } from './UserCard'

/** The page header: title, Save to database, Refresh, Help and the user card. */
export function Header({
  role,
  setRole,
  refresh,
  showHelp,
  title,
  save,
}: {
  refresh: () => void
  role: string
  setRole: (r: string) => void
  showHelp: (v: boolean) => void
  title: string
  /** Save to database; left out for guests. */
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
