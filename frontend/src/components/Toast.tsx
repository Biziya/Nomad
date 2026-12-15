import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Notice } from '../shared/toasts'

const styles = {
  success: { icon: CircleCheck, color: 'text-success', duration: 3000 },
  error: { icon: CircleX, color: 'text-error', duration: 0 },
  warning: { icon: TriangleAlert, color: 'text-warning', duration: 5000 },
  info: { icon: Info, color: 'text-info', duration: 3000 },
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
      className="toast motion-safe:transition starting:opacity-0 starting:translate-y-1 pointer-events-auto flex items-start gap-3 rounded-[10px] border border-solid border-line bg-surface p-3 text-[13px] text-[#192838] shadow-lg"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <Icon className={color} aria-hidden="true" />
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
        className="p-0 text-muted hover:text-primary"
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
