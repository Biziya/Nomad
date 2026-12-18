import { CloudCheck, LoaderCircle } from 'lucide-react'

/** Where the header's Save button was: edits save on their own, this says when. */
export function SaveStatus({ saving }: { saving: boolean }) {
  return (
    <span
      className="save-status flex items-center gap-1.5 text-[12px] font-medium text-muted"
      role="status"
      aria-live="polite"
    >
      {saving ? (
        <>
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Saving…
        </>
      ) : (
        <>
          <CloudCheck className="size-4 text-primary" aria-hidden="true" />
          All changes saved
        </>
      )}
    </span>
  )
}
