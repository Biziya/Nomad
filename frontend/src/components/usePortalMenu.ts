import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

/**
 * A menu that opens from a button but lives in a portal: on the page body,
 * or inside the open modal dialog the button is in (the rest of the page is
 * inert then) or the popover card it is in (both sit in the top layer). Fixed to the button's position, above sticky table headers
 * and toolbars, and never cut off by a scrolling table. It opens downward,
 * or upward when there isn't room below. Clicking elsewhere, scrolling the
 * page or resizing the window closes it.
 */
export function usePortalMenu<A extends HTMLElement, M extends HTMLElement>(
  open: boolean,
  close: () => void,
  align: 'left' | 'right' = 'left',
) {
  const anchor = useRef<A>(null)
  const menu = useRef<M>(null)
  const [place, setPlace] = useState<CSSProperties>({ visibility: 'hidden' })
  const [up, setUp] = useState(false)

  useLayoutEffect(() => {
    const a = anchor.current
    const m = menu.current
    if (!open || !a || !m) return
    const box = a.getBoundingClientRect()
    const height = m.offsetHeight
    const width = Math.max(m.offsetWidth, box.width)
    const below = innerHeight - box.bottom
    const flip = below < height + 8 && box.top > below
    const wanted = align === 'right' ? box.right - width : box.left
    const left = Math.max(4, Math.min(wanted, innerWidth - width - 4))
    setUp(flip)
    setPlace({
      position: 'fixed',
      left,
      minWidth: box.width,
      ...(flip
        ? { bottom: innerHeight - box.top + 4 }
        : { top: box.bottom + 4 }),
    })
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const inside = (target: EventTarget | null) =>
      target instanceof Node &&
      (!!anchor.current?.contains(target) || !!menu.current?.contains(target))
    const away = (e: Event) => {
      if (!inside(e.target)) close()
    }
    const resize = () => close()
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('scroll', away, true)
    window.addEventListener('resize', resize)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('scroll', away, true)
      window.removeEventListener('resize', resize)
    }
  }, [open, close])

  function portal(node: ReactNode) {
    if (!open) return null
    const host = anchor.current?.closest('dialog[open], [popover]') ?? document.body
    return createPortal(node, host)
  }

  return { anchor, menu, style: open ? place : undefined, up, portal }
}
