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
      <dl aria-live="polite">
        {changes.map(({ label, before, after }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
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
      {note && <p>{note}</p>}
      {children}
      <div className="review-buttons">
        <button
          autoFocus={cancel === 'Back'}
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
