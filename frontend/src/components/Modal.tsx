import { useRef, useLayoutEffect, type ReactNode } from 'react'
import { X, Trash2, type LucideIcon } from 'lucide-react'
export function Modal({
  icon: Icon,
  title,
  close,
  children,
}: {
  icon?: LucideIcon
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // showModal() focuses the first button (Close); a button marked
  // data-autofocus, such as a review's Cancel, takes focus instead.
  useLayoutEffect(() => {
    ref.current?.showModal()
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        // Esc asks the page to close it, so a form can ask first.
        e.preventDefault()
        close()
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section className="p-[22px]">
        <div className="line">
          <h2 className="flex min-w-0 items-center gap-[11px] text-[18px] tracking-[-0.5px] wrap-anywhere">
            {Icon && (
              <span
                className={
                  Icon === Trash2 ? 'review-icon remove' : 'review-icon'
                }
              >
                <Icon />
              </span>
            )}
            {title}
          </h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
