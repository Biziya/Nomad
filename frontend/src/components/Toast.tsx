import { CircleCheck, CircleX, TriangleAlert, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Notice, ToastType } from '../shared/toasts'

// Green: done. Yellow: check this. Red: failed, stays until dismissed.
const styles = {
  success: {
    icon: CircleCheck,
    title: 'Done',
    color: 'border-green-500 bg-green-50 text-green-900',
    iconColor: 'text-green-600',
    duration: 3000,
  },
  warning: {
    icon: TriangleAlert,
    title: 'Check this',
    color: 'border-amber-400 bg-amber-50 text-amber-950',
    iconColor: 'text-amber-500',
    duration: 5000,
  },
  error: {
    icon: CircleX,
    title: 'Couldn’t save',
    color: 'border-red-500 bg-red-50 text-red-900',
    iconColor: 'text-red-600',
    duration: 0,
  },
} satisfies Record<ToastType, object>

type Dismiss = (id: number) => void

function Toast({ item, dismiss }: { item: Notice; dismiss: Dismiss }) {
  const { icon: Icon, title, color, iconColor } = styles[item.type]
  // A toast with a button (such as Undo) stays longer, so there is time to use it.
  const base = styles[item.type].duration
  const duration = item.action && base ? Math.max(base, 6000) : base
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const element = useRef<HTMLDivElement>(null)
  const remaining = useRef(duration)
  useEffect(() => {
    if (!duration || hovered || focused) return
    const start = performance.now()
    let animation: Animation | undefined
    const timer = window.setTimeout(() => {
      const node = element.current
      if (
        !node ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return dismiss(item.id)
      animation = node.animate([{ opacity: 1 }, { opacity: 0 }], 150)
      animation.onfinish = () => dismiss(item.id)
    }, remaining.current)
    return () => {
      clearTimeout(timer)
      animation?.cancel()
      remaining.current -= performance.now() - start
    }
  }, [duration, hovered, focused, item.id, dismiss])

  return (
    <div
      ref={element}
      className={
        'toast motion-safe:transition starting:opacity-0 starting:translate-x-2 pointer-events-auto flex items-start gap-3 rounded-[10px] border border-l-4 border-solid py-3 pr-3 pl-3.5 text-[13px] shadow-[0_8px_24px_#14253426] ' +
        color
      }
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon aria-hidden="true" className={'mt-px size-5 ' + iconColor} />
      <div
        role={item.type === 'success' ? 'status' : 'alert'}
        className="grid min-w-0 flex-1 gap-0.5 leading-snug wrap-anywhere text-inherit"
      >
        <strong className="font-semibold">{item.title ?? title}</strong>
        <span className="opacity-90">{item.message}</span>
      </div>
      {item.action && (
        <button
          type="button"
          className="toast-action rounded-md px-2 py-1 font-semibold text-inherit underline-offset-2 hover:bg-black/10 hover:underline"
          onClick={() => {
            item.action?.run()
            dismiss(item.id)
          }}
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss notification"
        className="rounded-md p-1 text-inherit opacity-70 hover:bg-black/10 hover:opacity-100"
        onClick={() => dismiss(item.id)}
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

export function Toasts({
  items,
  dismiss,
}: {
  items: Notice[]
  dismiss: Dismiss
}) {
  // A modal makes the rest of the document inert, including fixed overlays.
  const [host, setHost] = useState<Element>(document.body)
  // Runs after every render: a dialog may have opened or closed since.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- no dependency list on purpose
  useLayoutEffect(() => {
    if (!items.length) return
    const modal = document.activeElement?.closest('dialog[open]')
    // oxlint-disable-next-line react/set-state-in-effect -- React skips the render when the host is unchanged
    setHost(modal ?? document.querySelector('dialog[open]') ?? document.body)
  })
  if (!items.length) return null
  return createPortal(
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 grid w-[min(350px,90vw)] gap-2"
      aria-label="Notifications"
    >
      {items.slice(0, 3).map((item) => (
        <Toast key={item.id} item={item} dismiss={dismiss} />
      ))}
    </div>,
    host,
  )
}
