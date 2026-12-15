import { useRef, useEffect, type ReactNode } from 'react'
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
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section>
        <div className="line">
          <h2>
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
