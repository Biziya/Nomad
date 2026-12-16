import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Notice } from '../shared/toasts'

const styles = {
  success: {
    icon: CircleCheck,
    color: 'border-green-400 bg-green-100 text-green-900',
    duration: 3000,
  },
  error: {
    icon: CircleX,
    color: 'border-red-400 bg-red-100 text-red-900',
    duration: 0,
  },
  warning: {
    icon: TriangleAlert,
    color: 'border-yellow-400 bg-yellow-100 text-yellow-950',
    duration: 5000,
  },
  info: {
    icon: Info,
    color: 'border-blue-300 bg-blue-50 text-info',
    duration: 3000,
  },
}

type Dismiss = (id: number) => void

function Toast({ item, dismiss }: { item: Notice; dismiss: Dismiss }) {
  const { icon: Icon, color, duration } = styles[item.type]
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
        'toast motion-safe:transition starting:opacity-0 starting:translate-y-1 pointer-events-auto flex items-start gap-3 rounded-[10px] border border-solid p-3 text-[13px] shadow-lg ' +
        color
      }
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon aria-hidden="true" />
      <div
        role={
          item.type === 'error' || item.type === 'warning' ? 'alert' : 'status'
        }
        className="min-w-0 flex-1 leading-normal wrap-anywhere text-inherit"
      >
        <span className="sr-only">{item.type}. </span>
        {item.message}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        className="rounded p-0 text-inherit hover:bg-black/10"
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
  useLayoutEffect(() => {
    if (!items.length) return
    const modal = document.activeElement?.closest('dialog[open]')
    setHost(modal ?? document.querySelector('dialog[open]') ?? document.body)
  })
  if (!items.length) return null
  return createPortal(
    <div
      className="pointer-events-none fixed top-[80px] right-4 z-50 grid w-[min(350px,90vw)] gap-2"
      aria-label="Notifications"
    >
      {items.slice(0, 3).map((item) => (
        <Toast key={item.id} item={item} dismiss={dismiss} />
      ))}
    </div>,
    host,
  )
}
