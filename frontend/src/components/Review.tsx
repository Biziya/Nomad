import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'

export type Change = { label: string; before?: string; after: string }

export function Review({
  changes,
  note,
  action,
  cancel,
  onAccept,
  onCancel,
  danger,
  children,
}: {
  changes: Change[]
  note?: string
  action: string
  cancel?: string
  onAccept: () => void
  onCancel: () => void
  danger?: boolean
  children?: ReactNode
}) {
  return (
    <div className="review-action">
      <dl
        className="m-0 rounded-[10px] border border-solid border-line bg-[#f8fafb] text-[13px]"
        aria-live="polite"
      >
        {changes.map(({ label, before, after }, i) => (
          <div
            className="grid grid-cols-[minmax(70px,25%)_1fr] items-baseline gap-[10px] px-[14px] py-[12px] leading-normal"
            key={i + label + after}
          >
            <dt>{label}</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-[6px] text-left">
              {before !== undefined && (
                <>
                  <span>{before || 'None'}</span>
                  <ArrowRight aria-label="changes to" />
                </>
              )}
              <strong>{after || 'None'}</strong>
            </dd>
          </div>
        ))}
      </dl>
      {note && (
        <p className="m-0 mt-[12px] text-[13px] leading-normal text-muted">
          {note}
        </p>
      )}
      {children}
      <div className="review-buttons mt-[22px] flex flex-wrap justify-end gap-[9px]">
        <button
          data-autofocus={cancel !== undefined || undefined}
          className="control"
          onClick={onCancel}
        >
          {cancel ?? 'Cancel'}
        </button>
        <button
          className={danger ? 'primary danger' : 'primary'}
          onClick={onAccept}
        >
          {action}
        </button>
      </div>
    </div>
  )
}
